import type {
  ContributionCalendar,
  ContributionDay,
  GitHubRepo,
  GitHubUser,
  Notice,
  OutsideContribution,
  ProfileBundle,
  ProfileResult,
} from "@/lib/types";

const API_BASE = "https://api.github.com";
const CONTRIBUTIONS_BASE = "https://github-contributions-api.jogruber.de/v4";
export const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_PREFIX = "streak-cards:v1:";
const REQUEST_TIMEOUT_MS = 20_000;
const CONTRIBUTIONS_TIMEOUT_MS = 15_000;

export class UserNotFoundError extends Error {
  constructor(username: string) {
    super(`GitHub user "${username}" was not found.`);
    this.name = "UserNotFoundError";
  }
}

export class GitHubRateLimitError extends Error {
  resource: string;
  resetAt: number | null;

  constructor(resource: string, resetAt: number | null) {
    super("GitHub's public API rate limit was reached.");
    this.name = "GitHubRateLimitError";
    this.resource = resource;
    this.resetAt = resetAt;
  }
}

export class GitHubApiError extends Error {
  status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

interface CachedProfile extends ProfileResult {}

interface SearchIssue {
  number?: number;
  title?: string;
  html_url?: string;
  state?: string;
  repository_url?: string;
  updated_at?: string;
  pull_request?: { merged_at?: string | null };
}

const inFlight = new Map<string, Promise<ProfileResult>>();

export function normalizeUsername(raw: string): string {
  let value = raw.trim();
  value = value.replace(/^https?:\/\/(www\.)?github\.com\//i, "");
  value = value.replace(/^github\.com\//i, "");
  value = value.split(/[?#]/)[0];
  value = value.replace(/^@+/, "");
  value = value.split("/")[0];
  return value.trim();
}

export function isValidGitHubUsername(username: string): boolean {
  return /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(username);
}

function cacheKeyFor(username: string): string {
  return `${CACHE_PREFIX}${username.toLowerCase()}`;
}

function readCache(username: string): CachedProfile | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(cacheKeyFor(username));
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<CachedProfile>;
    const age = Date.now() - (parsed.fetchedAt ?? 0);
    if (!parsed.bundle?.user?.login || typeof parsed.fetchedAt !== "number" || age < 0 || age > CACHE_TTL_MS) {
      window.localStorage.removeItem(cacheKeyFor(username));
      return null;
    }

    return parsed as CachedProfile;
  } catch {
    return null;
  }
}

function writeCache(username: string, result: ProfileResult): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(cacheKeyFor(username), JSON.stringify(result));
  } catch {
    // Storage can be full or blocked. The app still works without the cache.
  }
}

async function fetchGitHub(path: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    throw new GitHubApiError("Could not reach GitHub. Check your connection and try again.");
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.clone().json()) as { message?: unknown };
    return typeof data.message === "string" ? data.message : "";
  } catch {
    return "";
  }
}

function rateLimitFromResponse(response: Response, message: string): GitHubRateLimitError | null {
  const remaining = response.headers.get("x-ratelimit-remaining");
  const retryAfter = response.headers.get("retry-after");
  const isRateLimited =
    response.status === 429 ||
    (response.status === 403 && (remaining === "0" || retryAfter !== null || /rate limit/i.test(message)));

  if (!isRateLimited) return null;

  let resetAt: number | null = null;

  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      resetAt = Date.now() + seconds * 1000;
    }
  }

  if (resetAt === null) {
    const resetHeader = response.headers.get("x-ratelimit-reset");
    const epochSeconds = resetHeader ? Number(resetHeader) : NaN;
    if (Number.isFinite(epochSeconds) && epochSeconds > 0) {
      resetAt = epochSeconds * 1000;
    }
  }

  const resource = response.headers.get("x-ratelimit-resource") ?? "core";
  return new GitHubRateLimitError(resource, resetAt);
}

async function fetchUser(username: string): Promise<GitHubUser> {
  const response = await fetchGitHub(`/users/${encodeURIComponent(username)}`);

  if (response.status === 404) {
    throw new UserNotFoundError(username);
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    const rateLimit = rateLimitFromResponse(response, message);
    if (rateLimit) throw rateLimit;
    throw new GitHubApiError(message || "GitHub could not load this profile right now.", response.status);
  }

  const data = (await response.json()) as Partial<GitHubUser>;
  if (!data.login || typeof data.id !== "number") {
    throw new GitHubApiError("GitHub returned an unexpected profile response.");
  }

  return {
    login: data.login,
    id: data.id,
    avatar_url: data.avatar_url ?? "",
    html_url: data.html_url ?? `https://github.com/${data.login}`,
    name: typeof data.name === "string" ? data.name : null,
    bio: typeof data.bio === "string" ? data.bio : null,
    company: typeof data.company === "string" ? data.company : null,
    location: typeof data.location === "string" ? data.location : null,
    public_repos: Number(data.public_repos) || 0,
    followers: Number(data.followers) || 0,
    following: Number(data.following) || 0,
    created_at: data.created_at,
  };
}

interface ReposResult {
  repos: GitHubRepo[];
  notices: Notice[];
}

async function fetchAllRepos(login: string): Promise<ReposResult> {
  const repos: GitHubRepo[] = [];
  const notices: Notice[] = [];
  const perPage = 100;
  const maxPages = 50;
  const seen = new Set<number>();

  for (let page = 1; page <= maxPages; page += 1) {
    const response = await fetchGitHub(
      `/users/${encodeURIComponent(login)}/repos?per_page=${perPage}&page=${page}&type=owner&sort=pushed&direction=desc`,
    );

    if (!response.ok) {
      const message = await readErrorMessage(response);
      const rateLimit = rateLimitFromResponse(response, message);

      if (page === 1 && rateLimit) throw rateLimit;

      if (rateLimit) {
        notices.push({
          kind: "rate-limit",
          scope: "repos",
          resetAt: rateLimit.resetAt,
          message: `GitHub's public API limit was reached before every repository could be loaded. Showing the ${repos.length} repositories that loaded.`,
        });
      } else if (page === 1) {
        notices.push({
          kind: "warning",
          scope: "repos",
          message: message
            ? `GitHub could not load the repositories: ${message}`
            : "GitHub could not load the public repositories right now.",
        });
      } else {
        notices.push({
          kind: "warning",
          scope: "repos",
          message: `Some repositories could not be loaded. Showing the ${repos.length} repositories that loaded.`,
        });
      }
      break;
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      if (page === 1) {
        notices.push({
          kind: "warning",
          scope: "repos",
          message: "GitHub returned an unexpected repository response.",
        });
      }
      break;
    }

    for (const item of payload as GitHubRepo[]) {
      if (!item || typeof item.id !== "number" || seen.has(item.id)) continue;
      seen.add(item.id);
      repos.push({
        ...item,
        description: typeof item.description === "string" ? item.description : null,
        language: typeof item.language === "string" ? item.language : null,
        stargazers_count: Number(item.stargazers_count) || 0,
        forks_count: Number(item.forks_count) || 0,
        fork: Boolean(item.fork),
        parent: item.parent ?? null,
      });
    }

    if (payload.length < perPage) break;

    if (page === maxPages) {
      notices.push({
        kind: "warning",
        scope: "repos",
        message: `Showing the first ${repos.length} repositories. GitHub returns at most ${perPage} per page.`,
      });
    }
  }

  return { repos, notices };
}

interface ContributionsResult {
  calendar: ContributionCalendar | null;
  error: string | null;
}

function isContributionDay(value: unknown): value is ContributionDay {
  if (!value || typeof value !== "object") return false;
  const day = value as Partial<ContributionDay>;
  return typeof day.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && typeof day.count === "number";
}

async function fetchContributions(login: string): Promise<ContributionsResult> {
  try {
    const response = await fetch(`${CONTRIBUTIONS_BASE}/${encodeURIComponent(login)}?y=last`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(CONTRIBUTIONS_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      return { calendar: null, error: `The public contribution service returned status ${response.status}.` };
    }

    const payload = (await response.json()) as { contributions?: unknown };
    const rawDays = Array.isArray(payload.contributions) ? payload.contributions : [];
    const days: ContributionDay[] = rawDays
      .filter(isContributionDay)
      .map((day) => ({
        date: day.date,
        count: Math.max(0, Math.floor(day.count)),
        level: Math.max(0, Math.min(4, Math.floor(Number(day.level) || 0))),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    if (days.length === 0) {
      return { calendar: null, error: "The public contribution service returned no days for this profile." };
    }

    return { calendar: { days }, error: null };
  } catch {
    return { calendar: null, error: "The public contribution service could not be reached." };
  }
}

interface OutsideResult {
  items: OutsideContribution[];
  notice: Notice | null;
}

async function fetchOutsideContributions(login: string): Promise<OutsideResult> {
  const query = `author:${login} is:pr -user:${login}`;
  const path = `/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=30`;

  let response: Response;
  try {
    response = await fetchGitHub(path, 15_000);
  } catch {
    return {
      items: [],
      notice: {
        kind: "warning",
        scope: "outside",
        message: "Outside pull requests could not be loaded right now. The rest of the profile is up to date.",
      },
    };
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    const rateLimit = rateLimitFromResponse(response, message);

    if (rateLimit) {
      return {
        items: [],
        notice: {
          kind: "rate-limit",
          scope: "search",
          resetAt: rateLimit.resetAt,
          message: "GitHub's search limit was reached, so outside pull requests could not be loaded.",
        },
      };
    }

    if (response.status === 422) {
      return {
        items: [],
        notice: {
          kind: "warning",
          scope: "outside",
          message: "Outside pull requests could not be loaded right now. The rest of the profile is up to date.",
        },
      };
    }

    return {
      items: [],
      notice: {
        kind: "warning",
        scope: "outside",
        message: "Outside pull requests could not be loaded right now. The rest of the profile is up to date.",
      },
    };
  }

  let payload: { items?: unknown; total_count?: unknown };
  try {
    payload = (await response.json()) as { items?: unknown; total_count?: unknown };
  } catch {
    return {
      items: [],
      notice: {
        kind: "warning",
        scope: "outside",
        message: "Outside pull requests could not be loaded right now. The rest of the profile is up to date.",
      },
    };
  }

  const issues = Array.isArray(payload.items) ? (payload.items as SearchIssue[]) : [];
  const ownPrefix = `${login.toLowerCase()}/`;
  const grouped = new Map<
    string,
    {
      repoName: string;
      repoUrl: string;
      prs: Array<{ title: string; url: string; number: number; state: "open" | "closed"; merged: boolean; updatedAt: string }>;
    }
  >();

  for (const issue of issues) {
    if (!issue || !issue.repository_url || !issue.html_url || !issue.title) continue;

    const repoName = issue.repository_url.replace("https://api.github.com/repos/", "");
    if (!repoName || repoName.includes("/") === false) continue;
    if (repoName.toLowerCase().startsWith(ownPrefix)) continue;

    const entry = grouped.get(repoName) ?? {
      repoName,
      repoUrl: `https://github.com/${repoName}`,
      prs: [],
    };

    entry.prs.push({
      title: issue.title,
      url: issue.html_url,
      number: Number(issue.number) || 0,
      state: issue.state === "open" ? "open" : "closed",
      merged: Boolean(issue.pull_request?.merged_at),
      updatedAt: issue.updated_at ?? "",
    });

    grouped.set(repoName, entry);
  }

  const items: OutsideContribution[] = Array.from(grouped.values()).map((entry) => {
    const latest = entry.prs[0];
    return {
      repoName: entry.repoName,
      repoUrl: entry.repoUrl,
      latestPrTitle: latest.title,
      latestPrUrl: latest.url,
      prNumber: latest.number,
      prCount: entry.prs.length,
      state: latest.state,
      merged: latest.merged,
      updatedAt: latest.updatedAt,
    };
  });

  return { items, notice: null };
}

async function fetchProfileBundle(username: string): Promise<ProfileBundle> {
  const user = await fetchUser(username);
  const login = user.login;

  const [reposResult, contributionsResult, outsideResult] = await Promise.all([
    fetchAllRepos(login),
    fetchContributions(login),
    fetchOutsideContributions(login),
  ]);

  const notices: Notice[] = [...reposResult.notices];
  if (outsideResult.notice) notices.push(outsideResult.notice);

  return {
    user,
    repos: reposResult.repos,
    forks: reposResult.repos.filter((repo) => repo.fork),
    outsideContributions: outsideResult.items,
    contributions: contributionsResult.calendar,
    contributionsError: contributionsResult.error,
    notices,
  };
}

/**
 * Loads a public profile. Fresh localStorage results (5 minutes) are returned
 * without a network request. Matching requests in flight share one promise.
 */
export async function loadProfile(rawUsername: string): Promise<ProfileResult> {
  const username = normalizeUsername(rawUsername);

  if (!isValidGitHubUsername(username)) {
    throw new UserNotFoundError(username);
  }

  const cacheKey = username.toLowerCase();
  const cached = readCache(cacheKey);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const existing = inFlight.get(cacheKey);
  if (existing) return existing;

  const request = fetchProfileBundle(username)
    .then((bundle) => {
      const result: ProfileResult = { bundle, fetchedAt: Date.now(), fromCache: false };
      writeCache(cacheKey, result);
      return result;
    })
    .finally(() => {
      inFlight.delete(cacheKey);
    });

  inFlight.set(cacheKey, request);
  return request;
}
