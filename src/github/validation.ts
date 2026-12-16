import type { ContributionCalendarData } from '../types.ts';

function parseUtcDate(iso: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    throw new Error(`Invalid ISO date format: "${iso}"`);
  }
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Calendar date overflow/invalid: "${iso}"`);
  }
  return dt;
}

export interface ValidationOptions {
  readonly allowSampleSource?: boolean;
}

export function validateContributionData(
  data: ContributionCalendarData,
  options: ValidationOptions = {}
): void {
  if (!options.allowSampleSource && data.source !== 'github-graphql') {
    throw new Error(
      `Production generation requires live github-graphql data (got source="${data.source}").`
    );
  }

  if (!data.days || data.days.length === 0) {
    throw new Error('Contribution calendar contains zero days.');
  }

  const seenDates = new Set<string>();
  let computedTotal = 0;
  let computedEmpty = 0;
  let prevTime: number | null = null;

  for (let i = 0; i < data.days.length; i++) {
    const day = data.days[i];
    if (seenDates.has(day.date)) {
      throw new Error(`Duplicate contribution date detected: ${day.date}`);
    }
    seenDates.add(day.date);

    const utc = parseUtcDate(day.date);
    const time = utc.getTime();
    if (prevTime !== null) {
      const diffDays = Math.round((time - prevTime) / 86400000);
      if (diffDays !== 1) {
        throw new Error(
          `Non-contiguous or unsorted date at index ${i}: ${data.days[i - 1].date} -> ${day.date} (diff=${diffDays} days)`
        );
      }
    }
    prevTime = time;

    const expectedWeekday = utc.getUTCDay();
    if (day.weekday !== expectedWeekday) {
      throw new Error(
        `Weekday mismatch for ${day.date}: expected ${expectedWeekday}, got ${day.weekday}`
      );
    }

    if (!Number.isInteger(day.count) || day.count < 0) {
      throw new Error(`Invalid contribution count for ${day.date}: ${day.count}`);
    }

    if (![0, 1, 2, 3, 4].includes(day.level)) {
      throw new Error(`Invalid contribution level for ${day.date}: ${day.level}`);
    }

    computedTotal += day.count;
    if (day.count === 0) computedEmpty++;
  }

  if (computedTotal !== data.actualContributionCount) {
    throw new Error(
      `Contribution total mismatch: sum(days.count)=${computedTotal} !== actualContributionCount=${data.actualContributionCount}`
    );
  }

  if (computedEmpty !== data.emptyContributionDaysCount) {
    throw new Error(
      `Empty days mismatch: computed=${computedEmpty} !== emptyContributionDaysCount=${data.emptyContributionDaysCount}`
    );
  }
}
