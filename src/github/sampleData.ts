import type {
  ContributionCalendarData,
  ContributionDay,
  ContributionIntensity,
} from '../types.ts';

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeCalendarMetrics(days: readonly ContributionDay[]): {
  actualContributionCount: number;
  currentStreak: number;
  longestStreak: number;
  activeDays: number;
  emptyContributionDaysCount: number;
  maxDailyCount: number;
  totalWeeks: number;
  lastContributionDate: string;
} {
  let actualContributionCount = 0;
  let activeDays = 0;
  let emptyContributionDaysCount = 0;
  let maxDailyCount = 0;
  let longestStreak = 0;
  let runningStreak = 0;
  let totalWeeks = 1;

  for (const day of days) {
    if (day.weekIndex + 1 > totalWeeks) totalWeeks = day.weekIndex + 1;
    actualContributionCount += day.count;
    if (day.count > 0) {
      activeDays++;
      runningStreak++;
      if (runningStreak > longestStreak) longestStreak = runningStreak;
      if (day.count > maxDailyCount) maxDailyCount = day.count;
    } else {
      emptyContributionDaysCount++;
      runningStreak = 0;
    }
  }

  let currentStreak = 0;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx--;
  }
  while (idx >= 0 && days[idx].count > 0) {
    currentStreak++;
    idx--;
  }

  const lastContributionDate = days.length > 0 ? days[days.length - 1].date : '1970-01-01';

  return {
    actualContributionCount,
    currentStreak,
    longestStreak,
    activeDays,
    emptyContributionDaysCount,
    maxDailyCount,
    totalWeeks,
    lastContributionDate,
  };
}

export function intensityFromCount(count: number, maxRef = 14): ContributionIntensity {
  if (count <= 0) return 0;
  const ratio = count / Math.max(maxRef, 1);
  if (ratio <= 0.22) return 1;
  if (ratio <= 0.48) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function freezeCalendarData(
  data: Omit<ContributionCalendarData, 'days'> & { days: ContributionDay[] }
): ContributionCalendarData {
  const frozenDays = Object.freeze(data.days.map((d) => Object.freeze({ ...d })));
  return Object.freeze({
    ...data,
    days: frozenDays,
  });
}

/**
 * Generates deterministic 53-week contribution data using UTC calendar dates
 * (handles leap years and 53-week boundaries accurately).
 */
export function generateSampleContributionData(
  username = 'DayanandD',
  referenceIsoDate = '2026-12-15'
): ContributionCalendarData {
  const rand = createMulberry32(hashString(`living-city:${username}`));
  const totalWeeks = 53;

  const [y, m, d] = referenceIsoDate.split('-').map(Number);
  const endUtc = new Date(Date.UTC(y, m - 1, d));
  const endWeekday = endUtc.getUTCDay();

  const startUtc = new Date(endUtc);
  startUtc.setUTCDate(endUtc.getUTCDate() - endWeekday - (totalWeeks - 1) * 7);

  const rawDays: Array<{ date: string; count: number; weekday: number; weekIndex: number }> = [];
  const cursor = new Date(startUtc);

  for (let w = 0; w < totalWeeks; w++) {
    const sprintBoost = rand() > 0.72 ? 1.6 : rand() < 0.18 ? 0.55 : 1.0;

    for (let weekday = 0; weekday < 7; weekday++) {
      if (cursor.getTime() > endUtc.getTime()) break;
      const iso = cursor.toISOString().slice(0, 10);
      const isWeekend = weekday === 0 || weekday === 6;
      const emptyChance = isWeekend ? 0.48 : 0.21;

      let count = 0;
      if (rand() > emptyChance) {
        const base = Math.floor(Math.pow(rand(), 1.45) * 14 * sprintBoost) + 1;
        count = Math.min(base, 24);
      }

      rawDays.push({
        date: iso,
        count,
        weekday,
        weekIndex: w,
      });

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const maxCount = rawDays.reduce((max, item) => Math.max(max, item.count), 1);
  const days: ContributionDay[] = rawDays.map((item) => ({
    ...item,
    level: intensityFromCount(item.count, maxCount),
  }));

  const metrics = computeCalendarMetrics(days);

  return freezeCalendarData({
    username,
    ...metrics,
    source: 'sample-data',
    days,
  });
}
