import type {
  ContributionCalendarData,
  ContributionDay,
  ContributionIntensity,
} from '../types.ts';
import {
  computeCalendarMetrics,
  freezeCalendarData,
  generateSampleContributionData,
} from './sampleData.ts';

const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';

const CONTRIBUTION_QUERY = `
  query LivingCityContributions($login: String!) {
    user(login: $login) {
      login
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
      }
    }
  }
`;

export type GraphQLLevel =
  | 'NONE'
  | 'FIRST_QUARTILE'
  | 'SECOND_QUARTILE'
  | 'THIRD_QUARTILE'
  | 'FOURTH_QUARTILE';

interface GraphQLCalendarPayload {
  totalContributions: number;
  weeks: Array<{
    contributionDays: Array<{
      date: string;
      contributionCount: number;
      contributionLevel: GraphQLLevel;
      weekday: number;
    }>;
  }>;
}

interface GraphQLResponse {
  data?: {
    user?: {
      login: string;
      contributionsCollection?: {
        contributionCalendar?: GraphQLCalendarPayload;
      };
    } | null;
  };
  errors?: Array<{ message: string; type?: string }>;
}

export function mapGraphQLLevel(level: GraphQLLevel): ContributionIntensity {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    case 'NONE':
    default:
      return 0;
  }
}

export function normalizeGraphQLCalendar(
  username: string,
  calendar: GraphQLCalendarPayload
): ContributionCalendarData {
  const days: ContributionDay[] = [];
  calendar.weeks.forEach((week, weekIndex) => {
    for (const day of week.contributionDays) {
      days.push({
        date: day.date,
        count: Math.max(0, day.contributionCount),
        level: day.contributionCount <= 0 ? 0 : mapGraphQLLevel(day.contributionLevel),
        weekday: day.weekday,
        weekIndex,
      });
    }
  });

  const metrics = computeCalendarMetrics(days);

  return freezeCalendarData({
    username,
    actualContributionCount: calendar.totalContributions,
    currentStreak: metrics.currentStreak,
    longestStreak: metrics.longestStreak,
    activeDays: metrics.activeDays,
    emptyContributionDaysCount: metrics.emptyContributionDaysCount,
    maxDailyCount: metrics.maxDailyCount,
    totalWeeks: calendar.weeks.length || metrics.totalWeeks,
    lastContributionDate: metrics.lastContributionDate,
    source: 'github-graphql',
    days,
  });
}

export async function fetchGitHubContributions(
  username: string,
  token: string
): Promise<ContributionCalendarData> {
  if (!token || !token.trim()) {
    throw new Error('Missing GitHub token. Set GITHUB_TOKEN to query the GitHub GraphQL API.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(GITHUB_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        'Content-Type': 'application/json',
        'User-Agent': 'GitHub-Living-City/1.0',
      },
      body: JSON.stringify({
        query: CONTRIBUTION_QUERY,
        variables: { login: username },
      }),
      signal: controller.signal,
    });

    const remaining = response.headers.get('x-ratelimit-remaining');
    const resetAt = response.headers.get('x-ratelimit-reset');

    if (response.status === 403 || response.status === 429) {
      const resetInfo = resetAt
        ? ` Rate limit resets at ${new Date(Number(resetAt) * 1000).toISOString()}.`
        : '';
      throw new Error(
        `GitHub API rate limit exceeded (HTTP ${response.status}, remaining=${remaining ?? 'unknown'}).${resetInfo}`
      );
    }

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`GitHub GraphQL HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const payload = (await response.json()) as GraphQLResponse;

    if (payload.errors?.length) {
      const msg = payload.errors.map((e) => e.message).join('; ');
      throw new Error(`GitHub GraphQL error: ${msg}`);
    }

    const calendar = payload.data?.user?.contributionsCollection?.contributionCalendar;
    if (!calendar) {
      throw new Error(`No public contribution calendar returned for user "${username}".`);
    }

    return normalizeGraphQLCalendar(username, calendar);
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadContributionDataWithFallback(
  username: string,
  token?: string
): Promise<{ data: ContributionCalendarData; warning?: string }> {
  if (!token || !token.trim()) {
    return {
      data: generateSampleContributionData(username),
      warning: 'No GITHUB_TOKEN provided; using deterministic sample contribution data.',
    };
  }

  try {
    const data = await fetchGitHubContributions(username, token);
    return { data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      data: generateSampleContributionData(username),
      warning: `GitHub API fallback triggered: ${message}`,
    };
  }
}
