"use client";

import { AlertTriangle, Clock, CloudOff, Flame, FolderGit2, ImageDown, LoaderCircle, RefreshCw, Sparkles, TimerOff, UserX, ArrowRight } from "lucide-react";
import SearchForm from "@/components/SearchForm";
import { describeReset } from "@/lib/format";

export const SAMPLE_USERNAMES = ["torvalds", "gaearon", "mufadda42421"];

interface LandingHeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: () => void;
  onPick: (username: string) => void;
  loading?: boolean;
}

const FEATURES = [
  {
    icon: Flame,
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    title: "Streaks that tell the story",
    copy: "Current streak, longest streak and total contributions from the last year, drawn as a full contribution graph.",
  },
  {
    icon: FolderGit2,
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    title: "Projects, not noise",
    copy: "Every public repository with its main language, stars and forks, plus forks and pull requests outside their account.",
  },
  {
    icon: ImageDown,
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    title: "A card made to share",
    copy: "Download a sharp square or wide PNG, or copy a profile link with the username in it.",
  },
];

export function LandingHero({ query, onQueryChange, onSubmit, onPick, loading = false }: LandingHeroProps) {
  return (
    <>
      <section className="relative mx-auto max-w-5xl pb-12 pt-12 text-center sm:pb-16 sm:pt-18 lg:pt-24">
        <div className="animate-fade-up inline-flex">
          <span className="eyebrow-pill">
            <Sparkles size={13} aria-hidden="true" />
            GitHub profiles, ready to share
          </span>
        </div>

        <h1 className="animate-fade-up animate-delay-1 mx-auto mt-6 max-w-4xl font-display text-[46px] font-extrabold leading-[0.96] tracking-[-0.04em] text-ink sm:text-6xl lg:text-[84px]">
          Any GitHub profile,
          <br />
          <span className="bg-linear-to-r from-[#17803a] via-[#2da44e] to-[#6a9f12] bg-clip-text text-transparent dark:from-[#3ddc84] dark:via-[#a7f3c0] dark:to-[#c8f56a]">
            worth sharing.
          </span>
        </h1>

        <p className="animate-fade-up animate-delay-2 mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          Type a username. Get a shareable streak card and a clean list of public projects in seconds. No sign-in. No setup.
        </p>

        <div className="animate-fade-up animate-delay-3 mx-auto mt-8 max-w-2xl">
          <SearchForm
            variant="hero"
            value={query}
            onChange={onQueryChange}
            onSubmit={onSubmit}
            loading={loading}
            placeholder="Enter a GitHub username…"
          />
        </div>

        <div className="animate-fade-up animate-delay-4 mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-muted">
          <span className="font-semibold">Try a profile:</span>
          {SAMPLE_USERNAMES.map((username) => (
            <button
              key={username}
              type="button"
              onClick={() => onPick(username)}
              className="rounded-full border border-line bg-surface/80 px-3 py-1.5 font-bold text-ink transition duration-200 hover:-translate-y-0.5 hover:border-brand/45 hover:bg-surface"
            >
              @{username}
            </button>
          ))}
        </div>

        <p className="mt-4 text-[11px] font-medium text-muted/85">
          Public data only · Results are cached for 5 minutes · Everything runs in your browser
        </p>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 pb-8 md:grid-cols-3" aria-label="What you get">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              className={`panel panel-lift animate-fade-up p-5 text-left sm:p-6 ${index === 0 ? "animate-delay-2" : index === 1 ? "animate-delay-3" : "animate-delay-4"}`}
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${feature.tone}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-lg font-bold tracking-[-0.015em] text-ink">{feature.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{feature.copy}</p>
            </article>
          );
        })}
      </section>
    </>
  );
}

export function LoadingState({ username }: { username: string }) {
  return (
    <div className="mx-auto max-w-5xl pt-4 sm:pt-8" aria-busy="true" aria-live="polite">
      <div className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <LoaderCircle size={24} className="animate-spin" aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-xl font-bold tracking-[-0.015em] text-ink">
            Building @{username}&apos;s card
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Fetching public repositories, contribution activity and stars from GitHub.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="skeleton h-[132px]" />
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,0.9fr)]" aria-hidden="true">
        <div className="skeleton h-[340px]" />
        <div className="skeleton h-[340px]" />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div key={item} className="skeleton h-44" />
        ))}
      </div>
    </div>
  );
}

export type FailureKind = "not-found" | "rate-limit" | "error";

interface FailureStateProps {
  kind: FailureKind;
  username: string;
  message?: string;
  resetAt?: number | null;
  onRetry: () => void;
  onHome: () => void;
}

export function FailureState({ kind, username, message, resetAt, onRetry, onHome }: FailureStateProps) {
  const config =
    kind === "not-found"
      ? {
          icon: UserX,
          tone: "bg-brand-soft text-brand",
          title: `We couldn't find @${username}`,
          body: "Check the spelling, or try another GitHub username. Usernames use letters, numbers and single hyphens, up to 39 characters.",
        }
      : kind === "rate-limit"
        ? {
            icon: TimerOff,
            tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
            title: "GitHub's public API limit is reached",
            body: "GitHub allows a limited number of public requests per hour without a login. Wait for the reset, then try again.",
          }
        : {
            icon: CloudOff,
            tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
            title: "We couldn't load this profile",
            body: message || "GitHub did not answer. Check your connection and try again.",
          };

  const Icon = config.icon;

  return (
    <div className="mx-auto max-w-2xl pt-8 sm:pt-14">
      <section className="panel animate-fade-up relative overflow-hidden p-6 text-center sm:p-10" aria-live="polite">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-56 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
          style={{
            background:
              kind === "error"
                ? "radial-gradient(circle, rgba(244,63,94,0.18), transparent 65%)"
                : "radial-gradient(circle, rgba(61,220,132,0.22), transparent 65%)",
          }}
        />

        <div className="relative">
          <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${config.tone}`}>
            <Icon size={30} aria-hidden="true" />
          </span>

          <h1 className="mt-5 break-words font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
            {config.title}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-muted">{config.body}</p>

          {kind === "rate-limit" ? (
            <div className="mx-auto mt-6 flex max-w-md items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3.5 text-left text-sm text-amber-900 dark:text-amber-100">
              <Clock size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                <span className="font-bold">Reset time: </span>
                {describeReset(resetAt)}
              </p>
            </div>
          ) : null}

          <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            {kind !== "not-found" ? (
              <button type="button" onClick={onRetry} className="btn btn-primary h-11 w-full sm:w-auto">
                <RefreshCw size={16} aria-hidden="true" />
                Try again
              </button>
            ) : null}

            <button
              type="button"
              onClick={onHome}
              className={`btn h-11 w-full sm:w-auto ${kind === "not-found" ? "btn-primary" : "btn-secondary"}`}
            >
              {kind === "not-found" ? null : <AlertTriangle size={16} aria-hidden="true" />}
              {kind === "not-found" ? "Try another username" : "Search another username"}
              {kind === "not-found" ? <ArrowRight size={16} aria-hidden="true" /> : null}
            </button>
          </div>

          <p className="mt-6 text-xs font-medium text-muted">
            {kind === "not-found"
              ? "Tip: paste a full GitHub profile URL and Streak Cards will find the username."
              : "No login is needed. Public GitHub data is cached in this browser for 5 minutes."}
          </p>
        </div>
      </section>
    </div>
  );
}
