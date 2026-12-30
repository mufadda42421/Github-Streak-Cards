"use client";

import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/Logo";
import Logo from "@/components/Logo";
import ProfileView from "@/components/ProfileView";
import SearchForm from "@/components/SearchForm";
import { FailureState, LandingHero, LoadingState, type FailureKind } from "@/components/States";
import ThemeToggle from "@/components/ThemeToggle";
import { GithubMark } from "@/components/icons";
import {
  GitHubRateLimitError,
  UserNotFoundError,
  loadProfile,
  normalizeUsername,
} from "@/lib/github";
import type { ProfileResult } from "@/lib/types";

type Phase = "idle" | "loading" | "ready" | FailureKind;

interface Failure {
  kind: FailureKind;
  username: string;
  message?: string;
  resetAt?: number | null;
}

const HOME_TITLE = "Streak Cards — GitHub profiles worth sharing";

export default function StreakCardsApp({ initialUsername }: { initialUsername?: string }) {
  const initial = initialUsername ? normalizeUsername(initialUsername) : "";

  const [activeUsername, setActiveUsername] = useState(initial);
  const [phase, setPhase] = useState<Phase>(initial ? "loading" : "idle");
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [requestNonce, setRequestNonce] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!activeUsername) return;

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    setPhase("loading");
    setFailure(null);
    setResult(null);
    setHint(null);

    loadProfile(activeUsername)
      .then((loaded) => {
        if (requestRef.current !== requestId) return;

        const canonicalLogin = loaded.bundle.user.login;
        setResult(loaded);
        setPhase("ready");
        document.title = `@${canonicalLogin} · Streak Cards`;

        try {
          window.history.replaceState(null, "", `/u/${encodeURIComponent(canonicalLogin)}`);
        } catch {
          // The profile and share link still work when the URL cannot be changed.
        }
      })
      .catch((error: unknown) => {
        if (requestRef.current !== requestId) return;

        if (error instanceof UserNotFoundError) {
          setFailure({ kind: "not-found", username: activeUsername });
          setPhase("not-found");
          document.title = `@${activeUsername} not found · Streak Cards`;
          return;
        }

        if (error instanceof GitHubRateLimitError) {
          setFailure({ kind: "rate-limit", username: activeUsername, resetAt: error.resetAt });
          setPhase("rate-limit");
          document.title = "GitHub API limit reached · Streak Cards";
          return;
        }

        setFailure({
          kind: "error",
          username: activeUsername,
          message: error instanceof Error ? error.message : undefined,
        });
        setPhase("error");
        document.title = "Could not load profile · Streak Cards";
      });
  }, [activeUsername, requestNonce]);

  useEffect(() => {
    if (phase === "idle") document.title = HOME_TITLE;
  }, [phase]);

  const runSearch = (raw: string) => {
    const username = normalizeUsername(raw);
    setQuery(username);

    if (!username) {
      setHint("Enter a GitHub username to get started.");
      return;
    }

    setHint(null);

    try {
      window.history.replaceState(null, "", `/u/${encodeURIComponent(username)}`);
    } catch {
      // The search still works when the URL cannot be changed.
    }

    if (activeUsername && username.toLowerCase() === activeUsername.toLowerCase()) {
      setRequestNonce((value) => value + 1);
    } else {
      setActiveUsername(username);
    }

    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  };

  const retry = () => {
    setRequestNonce((value) => value + 1);
  };

  const goHome = () => {
    requestRef.current += 1;
    setActiveUsername("");
    setQuery("");
    setResult(null);
    setFailure(null);
    setHint(null);
    setPhase("idle");
    document.title = HOME_TITLE;

    try {
      window.history.replaceState(null, "", "/");
    } catch {
      // Ignore URL update failures.
    }

    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  };

  const showCompactSearch = phase !== "idle";

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <div aria-hidden="true" className="page-backdrop" />

      <header className="app-header sticky top-0 z-40 border-b border-line/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3 py-3">
            <Logo onHome={goHome} />

            {showCompactSearch ? (
              <div className="order-3 w-full md:order-none md:mx-4 md:max-w-xl md:flex-1">
                <SearchForm
                  variant="compact"
                  value={query}
                  onChange={(value) => {
                    setQuery(value);
                    if (hint) setHint(null);
                  }}
                  onSubmit={() => runSearch(query)}
                  loading={phase === "loading"}
                  placeholder="Search another GitHub username…"
                />
              </div>
            ) : null}

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[11px] font-bold text-muted lg:inline-flex">
                <GithubMark className="h-3.5 w-3.5" />
                Public data · No login
              </span>
              <ThemeToggle />
            </div>
          </div>

          {hint ? (
            <p role="alert" className="pb-3 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {hint}
            </p>
          ) : null}
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-3 sm:px-6 sm:pt-5 lg:px-8">
        {phase === "idle" ? (
          <LandingHero
            query={query}
            onQueryChange={(value) => {
              setQuery(value);
              if (hint) setHint(null);
            }}
            onSubmit={() => runSearch(query)}
            onPick={runSearch}
            loading={false}
          />
        ) : null}

        {phase === "loading" ? <LoadingState username={activeUsername} /> : null}

        {failure && (phase === "not-found" || phase === "rate-limit" || phase === "error") ? (
          <FailureState
            kind={failure.kind}
            username={failure.username}
            message={failure.message}
            resetAt={failure.resetAt}
            onRetry={retry}
            onHome={goHome}
          />
        ) : null}

        {phase === "ready" && result ? <ProfileView result={result} /> : null}
      </main>

      <footer className="relative z-10 border-t border-line/70">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-muted sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div className="flex items-center gap-2">
            <BrandMark size={22} />
            <span className="font-bold text-ink">Streak Cards</span>
            <span className="text-muted/50" aria-hidden="true">
              ·
            </span>
            <span>GitHub profiles worth sharing.</span>
          </div>
          <p>Public GitHub data only. Not affiliated with GitHub.</p>
        </div>
      </footer>
    </div>
  );
}
