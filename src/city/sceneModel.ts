import type {
  BuildingStyle,
  CityPlotModel,
  CitySceneModel,
  ContributionCalendarData,
  ContributionDay,
} from '../types.ts';

export const CELL_SPACING = 1.28;
export const ROAD_INTERVAL = 4; // Boulevard gap every 4 weeks
export const ROAD_EXTRA_GAP = 0.55;

const STYLES: readonly BuildingStyle[] = ['tower', 'spire', 'terraced', 'courtyard'];

export function pickBuildingStyle(day: ContributionDay): BuildingStyle {
  if (day.level === 4 && day.count >= 10) return 'spire';
  const hash = (day.weekIndex * 31 + day.weekday * 17 + day.count * 7) % STYLES.length;
  return STYLES[hash];
}

export function computeBuildingHeight(count: number, maxCount: number): number {
  if (count <= 0) return 0;
  const normalized = Math.log1p(count) / Math.log1p(Math.max(maxCount, 1));
  return 0.55 + normalized * 4.6;
}

export function weekToWorldX(weekIndex: number, totalWeeks: number): number {
  const roadCountBefore = Math.floor(weekIndex / ROAD_INTERVAL);
  const totalRoads = Math.floor(Math.max(0, totalWeeks - 1) / ROAD_INTERVAL);
  const rawWidth = Math.max(0, totalWeeks - 1) * CELL_SPACING + totalRoads * ROAD_EXTRA_GAP;
  return weekIndex * CELL_SPACING + roadCountBefore * ROAD_EXTRA_GAP - rawWidth / 2;
}

export function weekdayToWorldZ(weekday: number): number {
  return (weekday - 3) * CELL_SPACING;
}

/**
 * Single shared scene model consumed by Three.js preview, SVG exporter, and GIF exporter.
 * Source ContributionCalendarData is never mutated.
 */
export function buildCitySceneModel(data: ContributionCalendarData): CitySceneModel {
  const totalWeeks = Math.max(
    data.totalWeeks,
    data.days.reduce((m, d) => Math.max(m, d.weekIndex + 1), 1)
  );

  const minX = weekToWorldX(0, totalWeeks);
  const maxX = weekToWorldX(totalWeeks - 1, totalWeeks);
  const cityWidth = maxX - minX + 4.2;
  const cityDepth = 7 * CELL_SPACING + 4.2;

  const weeklyTotals = new Array<number>(totalWeeks).fill(0);
  const plots: CityPlotModel[] = [];

  for (const day of data.days) {
    weeklyTotals[day.weekIndex] = (weeklyTotals[day.weekIndex] ?? 0) + day.count;
    const isEmpty = day.count <= 0;
    const buildingHeight = isEmpty ? 0 : computeBuildingHeight(day.count, data.maxDailyCount);
    const style = isEmpty ? null : pickBuildingStyle(day);

    plots.push(
      Object.freeze({
        day,
        worldX: weekToWorldX(day.weekIndex, totalWeeks),
        worldZ: weekdayToWorldZ(day.weekday),
        buildingHeight,
        style,
        isEmpty,
        isoDepth: day.weekIndex + day.weekday,
      })
    );
  }

  const emptyContributionDays = Object.freeze(plots.filter((p) => p.isEmpty));

  // Deterministic serpentine route visiting ONLY zero-contribution days
  const fishRoute = Object.freeze(
    [...emptyContributionDays].sort((a, b) => {
      if (a.day.weekIndex !== b.day.weekIndex) {
        return a.day.weekIndex - b.day.weekIndex;
      }
      return a.day.weekIndex % 2 === 0
        ? a.day.weekday - b.day.weekday
        : b.day.weekday - a.day.weekday;
    })
  );

  return Object.freeze({
    sourceData: data,
    totalWeeks,
    plots: Object.freeze(plots),
    emptyContributionDays,
    fishRoute,
    weeklyTotals: Object.freeze(weeklyTotals),
    bounds: Object.freeze({
      minX,
      maxX,
      cityWidth,
      cityDepth,
    }),
  });
}
