export interface GitHubUser {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  name: string | null;
  bio: string | null;
  company?: string | null;
  location?: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at?: string;
}

export interface GitHubRepoParent {
  full_name: string;
  html_url: string;
  stargazers_count?: number;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  pushed_at: string | null;
  updated_at: string;
  created_at: string;
  archived?: boolean;
  parent?: GitHubRepoParent | null;
}

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export interface ContributionCalendar {
  days: ContributionDay[];
}

export interface OutsideContribution {
  repoName: string;
  repoUrl: string;
  latestPrTitle: string;
  latestPrUrl: string;
  prNumber: number;
  prCount: number;
  state: "open" | "closed";
  merged: boolean;
  updatedAt: string;
}

export interface Notice {
  kind: "rate-limit" | "warning";
  message: string;
  resetAt?: number | null;
  scope?: string;
}

export interface ProfileBundle {
  user: GitHubUser;
  repos: GitHubRepo[];
  forks: GitHubRepo[];
  outsideContributions: OutsideContribution[];
  contributions: ContributionCalendar | null;
  contributionsError: string | null;
  notices: Notice[];
}

export interface ProfileResult {
  bundle: ProfileBundle;
  fetchedAt: number;
  fromCache: boolean;
}

export interface StreakStats {
  current: number;
  longest: number;
  total: number;
  activeDays: number;
}

export interface LanguageStat {
  name: string;
  count: number;
  share: number;
  percent: number;
  color: string;
}
