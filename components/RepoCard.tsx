import { ArrowUpRight, GitFork, Star } from "lucide-react";
import { compactNumber, plural } from "@/lib/format";
import { languageColor } from "@/lib/languages";
import type { GitHubRepo } from "@/lib/types";

interface RepoCardProps {
  repo: GitHubRepo;
}

export default function RepoCard({ repo }: RepoCardProps) {
  const color = repo.language ? languageColor(repo.language) : "#8A9A90";
  const parent = repo.parent;

  return (
    <article className="panel panel-lift flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {repo.fork ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted">
                <GitFork size={10} aria-hidden="true" />
                Fork
              </span>
            ) : null}
            {repo.archived ? (
              <span className="inline-flex items-center rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted">
                Archived
              </span>
            ) : null}
          </div>
          <h3 className={`font-display text-[19px] font-bold leading-snug tracking-[-0.01em] text-ink ${repo.fork || repo.archived ? "mt-2" : ""}`}>
            <a
              href={repo.html_url}
              target="_blank"
              rel="noopener noreferrer"
              className="break-words transition-colors duration-200 hover:text-brand"
            >
              {repo.name}
            </a>
          </h3>
        </div>
        <a
          href={repo.html_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${repo.name} on GitHub`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-muted transition duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:text-brand"
        >
          <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>

      {repo.fork && parent?.full_name ? (
        <p className="mt-1 text-xs text-muted">
          Forked from{" "}
          <a
            href={parent.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand hover:underline"
          >
            {parent.full_name}
          </a>
        </p>
      ) : null}

      <p className={`mt-2.5 line-clamp-3 text-sm leading-relaxed ${repo.description ? "text-muted" : "italic text-muted/75"}`}>
        {repo.description || "No description provided."}
      </p>

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/70 pt-4 text-xs">
          <span className="flex min-w-0 items-center gap-1.5 font-bold text-ink">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            <span className="truncate">{repo.language ?? "No language"}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3 font-semibold text-muted">
            <span className="inline-flex items-center gap-1" title={`${repo.stargazers_count} ${plural(repo.stargazers_count, "star")}`}>
              <Star size={14} aria-hidden="true" />
              {compactNumber(repo.stargazers_count)}
              <span className="sr-only">{plural(repo.stargazers_count, "star")}</span>
            </span>
            <span className="inline-flex items-center gap-1" title={`${repo.forks_count} ${plural(repo.forks_count, "fork")}`}>
              <GitFork size={14} aria-hidden="true" />
              {compactNumber(repo.forks_count)}
              <span className="sr-only">{plural(repo.forks_count, "fork")}</span>
            </span>
          </span>
        </div>
        <a
          href={repo.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="group/link mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand transition-colors hover:text-ink"
        >
          View repository
          <ArrowUpRight
            size={15}
            aria-hidden="true"
            className="transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
          />
        </a>
      </div>
    </article>
  );
}
