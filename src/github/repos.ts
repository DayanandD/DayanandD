import type { RepoLanguageStat, RepoTelemetrySummary } from '../types.ts';

const LANGUAGE_COLORS: Record<string, string> = {
  HTML: '#EF3340',
  CSS: '#00E5FF',
  JavaScript: '#F59E0B',
  TypeScript: '#3B82F6',
  SCSS: '#EC4899',
  Java: '#F97316',
  'C#': '#8B5CF6',
};

interface GitHubRepoItem {
  name: string;
  language: string | null;
  fork: boolean;
}

export async function fetchRepoTelemetry(
  username: string,
  token?: string
): Promise<RepoTelemetrySummary> {
  const headers: Record<string, string> = {
    'User-Agent': 'Midnight-Pursuit-Profile/1.0',
    Accept: 'application/vnd.github+json',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`,
      { headers, signal: controller.signal }
    );
    if (!res.ok) {
      throw new Error(`GitHub Repos API HTTP ${res.status}`);
    }
    const repos = (await res.json()) as GitHubRepoItem[];
    const counts = new Map<string, number>();
    let totalWithLang = 0;

    for (const repo of repos) {
      if (!repo.language) continue;
      counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
      totalWithLang++;
    }

    const languages: RepoLanguageStat[] = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({
        name,
        count,
        percentage: totalWithLang > 0 ? Math.round((count / totalWithLang) * 1000) / 10 : 0,
        color: LANGUAGE_COLORS[name] ?? '#A1A1AA',
      }));

    return Object.freeze({
      username,
      publicRepoCount: repos.length,
      languages: Object.freeze(languages),
      source: 'github-rest',
    });
  } finally {
    clearTimeout(timeout);
  }
}
