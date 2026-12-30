import { languageColor } from "@/lib/languages";
import type { GitHubRepo, LanguageStat } from "@/lib/types";

export function sumStars(repos: GitHubRepo[]): number {
  return repos.reduce((total, repo) => total + (Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0), 0);
}

export function getTopLanguages(repos: GitHubRepo[], max = 5): LanguageStat[] {
  const counts = new Map<string, number>();

  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }

  const total = Array.from(counts.values()).reduce((sum, count) => sum + count, 0);

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([name, count]) => {
      const share = total > 0 ? count / total : 0;
      return {
        name,
        count,
        share,
        percent: Math.round(share * 100),
        color: languageColor(name),
      };
    });
}

export function countDistinctLanguages(repos: GitHubRepo[]): number {
  const names = new Set<string>();
  for (const repo of repos) {
    if (repo.language) names.add(repo.language);
  }
  return names.size;
}

export function sortByActivity(repos: GitHubRepo[]): GitHubRepo[] {
  const time = (repo: GitHubRepo) => {
    const parsed = Date.parse(repo.pushed_at ?? repo.updated_at ?? repo.created_at ?? "");
    return Number.isFinite(parsed) ? parsed : 0;
  };

  return [...repos].sort((a, b) => time(b) - time(a) || a.name.localeCompare(b.name));
}
