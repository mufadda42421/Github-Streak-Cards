"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookMarked,
  Building2,
  Check,
  Clock,
  Code2,
  ExternalLink,
  GitFork,
  GitPullRequest,
  ImageDown,
  Link2,
  MapPin,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import ContributionGraph from "@/components/ContributionGraph";
import { GithubMark } from "@/components/icons";
import RepoCard from "@/components/RepoCard";
import ShareCardSection from "@/components/ShareCardSection";
import { computeStreaks, formatRangeLabel } from "@/lib/contributions";
import { describeReset, formatRelativeFetched, fullNumber, plural } from "@/lib/format";
import { countDistinctLanguages, getTopLanguages, sortByActivity, sumStars } from "@/lib/metrics";
import type { Notice, OutsideContribution, ProfileResult } from "@/lib/types";

interface ProfileViewProps {
  result: ProfileResult;
}

const FORK_PREVIEW_COUNT = 6;

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_, reject) => {
          window.setTimeout(() => reject(new Error("Clipboard request timed out.")), 1500);
        }),
      ]);
      return;
    } catch {
      // Fall through to the selection-based fallback.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "0";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);
  const copied = document.execCommand("copy");
  textarea.remove();

  if (!copied) throw new Error("Copy failed.");
}

function NoticeBanner({ notice }: { notice: Notice }) {
  const isRateLimit = notice.kind === "rate-limit";
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-sm text-amber-900 dark:text-amber-100"
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-bold">{isRateLimit ? "GitHub's API limit reached" : "Some data could not be loaded"}</p>
        <p className="mt-0.5 leading-relaxed text-amber-900/80 dark:text-amber-100/80">
          {notice.message}
          {isRateLimit && notice.resetAt ? ` ${describeReset(notice.resetAt)}` : ""}
        </p>
      </div>
    </div>
  );
}

function OutsideCard({ item }: { item: OutsideContribution }) {
  const stateLabel = item.merged ? "Merged" : item.state === "open" ? "Open" : "Closed";
  const stateClass = item.merged
    ? "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300"
    : item.state === "open"
      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300";

  return (
    <article className="panel panel-lift flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
            <GitPullRequest size={13} aria-hidden="true" />
            {item.prCount} {plural(item.prCount, "pull request")}
          </p>
          <h4 className="mt-1.5 break-words font-display text-[17px] font-bold leading-snug tracking-[-0.01em]">
            <a
              href={item.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors duration-200 hover:text-brand"
            >
              {item.repoName}
            </a>
          </h4>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold ${stateClass}`}>{stateLabel}</span>
      </div>

      <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted">
        <a
          href={item.latestPrUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors duration-200 hover:text-ink hover:underline"
        >
          {item.latestPrTitle}
        </a>
      </p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/70 pt-4 text-xs font-bold">
        <a
          href={item.latestPrUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-brand hover:underline"
        >
          <GitPullRequest size={14} aria-hidden="true" />
          View pull request #{item.prNumber}
        </a>
        <a
          href={item.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-muted transition-colors duration-200 hover:text-ink"
        >
          View repo
          <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export default function ProfileView({ result }: ProfileViewProps) {
  const { bundle, fetchedAt, fromCache } = result;
  const { user, contributions, contributionsError, notices } = bundle;
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [showAllForks, setShowAllForks] = useState(false);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const streak = useMemo(() => (contributions ? computeStreaks(contributions.days) : null), [contributions]);
  const totalStars = useMemo(() => sumStars(bundle.repos), [bundle.repos]);
  const languages = useMemo(() => getTopLanguages(bundle.repos, 5), [bundle.repos]);
  const totalLanguages = useMemo(() => countDistinctLanguages(bundle.repos), [bundle.repos]);
  const sortedRepos = useMemo(() => sortByActivity(bundle.repos), [bundle.repos]);
  const forks = useMemo(() => sortedRepos.filter((repo) => repo.fork), [sortedRepos]);
  const visibleForks = showAllForks ? forks : forks.slice(0, FORK_PREVIEW_COUNT);
  const hasMoreForks = forks.length > FORK_PREVIEW_COUNT;
  const outside = bundle.outsideContributions;
  const rangeLabel = useMemo(() => (contributions ? formatRangeLabel(contributions.days) : "Last 12 months"), [contributions]);

  const hasRepoNotice = notices.some((notice) => notice.scope === "repos");
  const outsideNotice = notices.find((notice) => notice.scope === "search" || notice.scope === "outside") ?? null;

  const statCards = [
    {
      label: "Followers",
      value: fullNumber(user.followers),
      hint: "people following",
      icon: Users,
      tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Following",
      value: fullNumber(user.following),
      hint: "accounts followed",
      icon: UserPlus,
      tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    },
    {
      label: "Public repos",
      value: fullNumber(user.public_repos),
      hint: "visible on GitHub",
      icon: BookMarked,
      tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
    },
    {
      label: "Total stars",
      value: fullNumber(totalStars),
      hint: "from public repos",
      icon: Star,
      tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    },
  ];

  const handleCopyProfileLink = async () => {
    const profileUrl = `${window.location.origin}/u/${encodeURIComponent(user.login)}`;
    let nextState: "copied" | "error" = "copied";
    try {
      await copyText(profileUrl);
    } catch {
      nextState = "error";
    }

    setCopyState(nextState);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      setCopyState("idle");
      copyTimer.current = null;
    }, 2200);
  };

  return (
    <div className="pb-4">
      {/* Profile hero */}
      <section className="panel animate-fade-up relative overflow-hidden p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full blur-2xl"
          style={{ background: "radial-gradient(circle, rgba(61,220,132,0.30), transparent 65%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full blur-2xl"
          style={{ background: "radial-gradient(circle, rgba(200,245,106,0.20), transparent 65%)" }}
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start">
            <div className="relative w-fit shrink-0">
              <div className="rounded-full bg-linear-to-br from-[#3ddc84] via-[#8ce99a] to-[#c8f56a] p-[3px] shadow-[0_18px_36px_-20px_rgba(45,164,78,0.75)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={user.avatar_url}
                  alt={`@${user.login} avatar`}
                  width={112}
                  height={112}
                  className="h-24 w-24 rounded-full border-4 border-surface bg-surface-2 object-cover sm:h-28 sm:w-28"
                />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="break-words font-display text-3xl font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-4xl">
                  {user.name?.trim() || user.login}
                </h1>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-bold text-muted">
                  @{user.login}
                </span>
              </div>

              <p className={`mt-2.5 max-w-2xl text-[15px] leading-relaxed ${user.bio ? "text-muted" : "italic text-muted/75"}`}>
                {user.bio || "No bio yet."}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <a
                  href={user.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-brand"
                >
                  <GithubMark className="h-4 w-4" />
                  github.com/{user.login}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
                {user.location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={15} aria-hidden="true" />
                    {user.location}
                  </span>
                ) : null}
                {user.company ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 size={15} aria-hidden="true" />
                    {user.company}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:flex-col lg:items-stretch xl:flex-row">
            <a href="#share-card" className="btn btn-primary h-11">
              <ImageDown size={17} aria-hidden="true" />
              Get your card
            </a>
            <button
              type="button"
              onClick={handleCopyProfileLink}
              className="btn btn-secondary h-11"
              title="Copy profile link"
            >
              {copyState === "copied" ? (
                <Check size={17} aria-hidden="true" />
              ) : copyState === "error" ? (
                <AlertTriangle size={17} aria-hidden="true" />
              ) : (
                <Link2 size={17} aria-hidden="true" />
              )}
              <span aria-live="polite">
                {copyState === "copied" ? "Link copied!" : copyState === "error" ? "Copy failed" : "Copy profile link"}
              </span>
            </button>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line/70 pt-4 text-xs font-medium text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} aria-hidden="true" />
            {fromCache ? `Loaded from cache · fetched ${formatRelativeFetched(fetchedAt)}` : "Fresh from GitHub"}
          </span>
          <span className="text-muted/40" aria-hidden="true">
            ·
          </span>
          <span>Saved in this browser for 5 minutes</span>
          {copyState === "error" ? (
            <span className="text-rose-600 dark:text-rose-300" role="alert">
              Your browser blocked copy. Use the address bar link instead.
            </span>
          ) : null}
        </div>
      </section>

      {notices.length > 0 ? (
        <div className="mt-4 space-y-2.5">
          {notices.map((notice, index) => (
            <NoticeBanner key={`${notice.scope ?? "notice"}-${index}`} notice={notice} />
          ))}
        </div>
      ) : null}

      {/* Headline stats */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`panel panel-lift animate-fade-up p-4 sm:p-5 ${index === 0 ? "animate-delay-1" : index === 1 ? "animate-delay-2" : index === 2 ? "animate-delay-3" : "animate-delay-4"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-muted">{card.label}</span>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                  <Icon size={17} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums text-ink sm:text-4xl">
                {card.value}
              </p>
              <p className="mt-2 text-xs font-medium text-muted">{card.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Contribution graph + top languages */}
      <div className="mt-5 grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,0.9fr)]">
        <div className="animate-fade-up animate-delay-2 min-w-0">
          <ContributionGraph calendar={contributions} error={contributionsError} />
        </div>

        <section className="panel animate-fade-up animate-delay-3 flex h-full min-w-0 flex-col p-5 sm:p-6" aria-labelledby="languages-heading">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="languages-heading" className="font-display text-xl font-bold tracking-[-0.015em] text-ink sm:text-[22px]">
                Top languages
              </h2>
              <p className="mt-1 text-sm text-muted">By primary language across public repos.</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Code2 size={18} aria-hidden="true" />
            </span>
          </div>

          {languages.length === 0 ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2/50 px-4 py-8 text-center">
              <p className="font-display text-base font-bold text-ink">No language data yet.</p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">
                {hasRepoNotice ? "Repositories could not be loaded right now." : "Public repositories without a main language do not appear here."}
              </p>
            </div>
          ) : (
            <div className="mt-6 flex flex-1 flex-col justify-center gap-4">
              {languages.map((language) => (
                <div key={language.name}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2 font-bold text-ink">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: language.color }} aria-hidden="true" />
                      <span className="truncate">{language.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted">
                      {language.count} {plural(language.count, "repo")} · {language.percent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full transition-[width] duration-700 ease-out"
                      style={{ width: `${Math.max(4, Math.min(100, language.share * 100))}%`, backgroundColor: language.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {totalLanguages > 5 ? (
            <p className="mt-5 border-t border-line/70 pt-4 text-xs font-medium text-muted">
              Top 5 of {totalLanguages} languages found in public repos.
            </p>
          ) : null}
        </section>
      </div>

      {/* Social card */}
      <div className="animate-fade-up animate-delay-4 mt-6">
        <ShareCardSection
          user={user}
          streak={streak}
          totalStars={totalStars}
          repoCount={bundle.repos.length}
          languages={languages}
          days={contributions?.days ?? null}
          rangeLabel={rangeLabel}
        />
      </div>

      {/* Public repositories */}
      <section id="repositories" className="mt-12 scroll-mt-[136px] md:scroll-mt-24" aria-labelledby="repositories-heading">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow-pill">Projects</span>
            <h2 id="repositories-heading" className="mt-3 font-display text-[28px] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
              Public repositories
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
              All public repositories for @{user.login}, with the most recently active first.
            </p>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-bold text-muted">
            {fullNumber(user.public_repos)} public {plural(user.public_repos, "repo")}
          </span>
        </div>

        {sortedRepos.length > 0 ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sortedRepos.map((repo) => (
              <RepoCard key={repo.id} repo={repo} />
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-9 text-center">
            <p className="font-display text-lg font-bold text-ink">
              {hasRepoNotice ? "Repositories could not be loaded right now." : "No public repositories yet."}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              {hasRepoNotice
                ? "The notice above explains what happened. The rest of the profile is still available."
                : `When @${user.login} publishes a repository, it will show up here.`}
            </p>
          </div>
        )}
      </section>

      {/* Contributed repos */}
      <section id="contributed" className="mt-12 scroll-mt-[136px] md:scroll-mt-24" aria-labelledby="contributed-heading">
        <div>
          <span className="eyebrow-pill">Community</span>
          <h2 id="contributed-heading" className="mt-3 font-display text-[28px] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
            Repos they contribute to
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
            Public forks owned by @{user.login}, plus pull requests sent to repositories outside their own account.
          </p>
        </div>

        <div className="mt-7 space-y-9">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300">
                <GitFork size={17} aria-hidden="true" />
              </span>
              <h3 className="font-display text-xl font-bold tracking-[-0.015em] text-ink">Forks</h3>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold tabular-nums text-muted">
                {fullNumber(forks.length)}
              </span>
              {hasMoreForks ? (
                <button
                  type="button"
                  onClick={() => setShowAllForks((value) => !value)}
                  aria-expanded={showAllForks}
                  className="btn btn-secondary ml-auto h-9 px-3.5 text-xs"
                >
                  {showAllForks ? "Show fewer forks" : `Show all ${fullNumber(forks.length)} forks`}
                </button>
              ) : null}
            </div>

            {visibleForks.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleForks.map((repo) => (
                  <RepoCard key={repo.id} repo={repo} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-6 text-sm text-muted">
                {hasRepoNotice ? "Forks could not be loaded right now." : "No public forks yet."}
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-300">
                <GitPullRequest size={17} aria-hidden="true" />
              </span>
              <h3 className="font-display text-xl font-bold tracking-[-0.015em] text-ink">Outside pull requests</h3>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold tabular-nums text-muted">
                {fullNumber(outside.length)} {plural(outside.length, "repo")}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-muted">Repositories outside @{user.login}&apos;s account with recent pull requests.</p>

            {outside.length > 0 ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {outside.map((item) => (
                  <OutsideCard key={item.repoName} item={item} />
                ))}
              </div>
            ) : outsideNotice ? (
              <div
                role="status"
                className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-sm leading-relaxed text-amber-900 dark:text-amber-100"
              >
                <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  {outsideNotice.message}
                  {outsideNotice.resetAt ? ` ${describeReset(outsideNotice.resetAt)}` : ""}
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-6 text-sm text-muted">
                No recent pull requests to outside repositories were found. Only public pull requests from the latest activity are listed.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
