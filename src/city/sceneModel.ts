import type {
  BuildingStyle,
  CityBridgeModel,
  CityPlotModel,
  CitySceneModel,
  ContributionCalendarData,
  ContributionDay,
} from '../types.ts';

export const CELL_SPACING = 1.24;
export const CANAL_HALF_WIDTH = 1.9;
export const BOULEVARD_INTERVAL = 7;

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

/**
 * Splits calendar weeks into 4 chronological districts (~14w each) in a 2x2 grid
 * separated by a central canal cross (x=0 and z=0).
 */
export function getDistrictAssignment(
  weekIndex: number,
  totalWeeks: number
): { district: 0 | 1 | 2 | 3; localWeek: number; districtWeeks: number } {
  const q1 = Math.ceil(totalWeeks / 4);
  const q2 = Math.ceil(totalWeeks / 2);
  const q3 = Math.ceil((totalWeeks * 3) / 4);

  if (weekIndex < q1) return { district: 0, localWeek: weekIndex, districtWeeks: q1 };
  if (weekIndex < q2) return { district: 1, localWeek: weekIndex - q1, districtWeeks: q2 - q1 };
  if (weekIndex < q3) return { district: 2, localWeek: weekIndex - q2, districtWeeks: q3 - q2 };
  return { district: 3, localWeek: weekIndex - q3, districtWeeks: Math.max(1, totalWeeks - q3) };
}

export function buildCitySceneModel(data: ContributionCalendarData): CitySceneModel {
  const totalWeeks = Math.max(
    data.totalWeeks,
    data.days.reduce((m, d) => Math.max(m, d.weekIndex + 1), 1)
  );

  const weeklyTotals = new Array<number>(totalWeeks).fill(0);
  const plots: CityPlotModel[] = [];

  const maxDistrictWeeks = Math.ceil(totalWeeks / 4);
  const districtSpanX = maxDistrictWeeks * CELL_SPACING;
  const districtSpanZ = 7 * CELL_SPACING;
  const roadMargin = 1.85;

  // Quadrant centers offset from the central canal cross
  const offsetX = CANAL_HALF_WIDTH + roadMargin + districtSpanX / 2;
  const offsetZ = CANAL_HALF_WIDTH + roadMargin + districtSpanZ / 2;

  for (const day of data.days) {
    weeklyTotals[day.weekIndex] = (weeklyTotals[day.weekIndex] ?? 0) + day.count;
    const { district, localWeek, districtWeeks } = getDistrictAssignment(day.weekIndex, totalWeeks);

    const isEast = district === 1 || district === 3;
    const isSouth = district === 2 || district === 3;

    const localX = (localWeek - (districtWeeks - 1) / 2) * CELL_SPACING;
    const localZ = (day.weekday - 3) * CELL_SPACING;

    const worldX = (isEast ? offsetX : -offsetX) + localX;
    const worldZ = (isSouth ? offsetZ : -offsetZ) + localZ;

    const isEmpty = day.count <= 0;
    const buildingHeight = isEmpty ? 0 : computeBuildingHeight(day.count, data.maxDailyCount);
    const style = isEmpty ? null : pickBuildingStyle(day);

    plots.push(
      Object.freeze({
        day,
        district,
        worldX,
        worldZ,
        buildingHeight,
        style,
        isEmpty,
        isoDepth: worldX + worldZ,
      })
    );
  }

  const minX = -offsetX - districtSpanX / 2 - roadMargin;
  const maxX = offsetX + districtSpanX / 2 + roadMargin;
  const minZ = -offsetZ - districtSpanZ / 2 - roadMargin;
  const maxZ = offsetZ + districtSpanZ / 2 + roadMargin;

  // 4 Bridges spanning the central canal cross
  const bridgeOffsetX = offsetX * 0.62;
  const bridgeOffsetZ = offsetZ * 0.68;
  const bridges: CityBridgeModel[] = [
    Object.freeze({ id: 'north-bridge', x: 0, z: -bridgeOffsetZ, orientation: 'x', length: CANAL_HALF_WIDTH * 2 + 1.4, width: 1.8 }),
    Object.freeze({ id: 'south-bridge', x: 0, z: bridgeOffsetZ, orientation: 'x', length: CANAL_HALF_WIDTH * 2 + 1.4, width: 1.8 }),
    Object.freeze({ id: 'west-bridge', x: -bridgeOffsetX, z: 0, orientation: 'z', length: CANAL_HALF_WIDTH * 2 + 1.4, width: 1.8 }),
    Object.freeze({ id: 'east-bridge', x: bridgeOffsetX, z: 0, orientation: 'z', length: CANAL_HALF_WIDTH * 2 + 1.4, width: 1.8 }),
  ];

  // Closed pursuit road circuit crossing all 4 bridges and looping through all 4 districts
  const outerX = offsetX + districtSpanX / 2 + 0.9;
  const outerZ = offsetZ + districtSpanZ / 2 + 0.9;
  const innerX = CANAL_HALF_WIDTH + 0.95;
  const innerZ = CANAL_HALF_WIDTH + 0.95;

  const pursuitLoop = Object.freeze({
    points: Object.freeze([
      { x: -bridgeOffsetX, z: -innerZ },
      { x: -outerX, z: -innerZ },
      { x: -outerX, z: -outerZ },
      { x: -innerX, z: -outerZ },
      { x: -innerX, z: -bridgeOffsetZ },
      { x: innerX, z: -bridgeOffsetZ },
      { x: innerX, z: -outerZ },
      { x: outerX, z: -outerZ },
      { x: outerX, z: -innerZ },
      { x: bridgeOffsetX, z: -innerZ },
      { x: bridgeOffsetX, z: innerZ },
      { x: outerX, z: innerZ },
      { x: outerX, z: outerZ },
      { x: innerX, z: outerZ },
      { x: innerX, z: bridgeOffsetZ },
      { x: -innerX, z: bridgeOffsetZ },
      { x: -innerX, z: outerZ },
      { x: -outerX, z: outerZ },
      { x: -outerX, z: innerZ },
      { x: -bridgeOffsetX, z: innerZ },
    ]),
  });

  const helicopterLoop = Object.freeze({
    points: Object.freeze([
      { x: -offsetX * 0.95, z: -offsetZ * 0.85 },
      { x: 0, z: -offsetZ * 1.1 },
      { x: offsetX * 0.95, z: -offsetZ * 0.85 },
      { x: offsetX * 1.1, z: 0 },
      { x: offsetX * 0.95, z: offsetZ * 0.85 },
      { x: 0, z: offsetZ * 1.1 },
      { x: -offsetX * 0.95, z: offsetZ * 0.85 },
      { x: -offsetX * 1.1, z: 0 },
    ]),
  });

  const emptyContributionDays = Object.freeze(plots.filter((p) => p.isEmpty));

  return Object.freeze({
    sourceData: data,
    totalWeeks,
    plots: Object.freeze(plots),
    emptyContributionDays,
    weeklyTotals: Object.freeze(weeklyTotals),
    bridges: Object.freeze(bridges),
    pursuitLoop,
    helicopterLoop,
    bounds: Object.freeze({
      minX,
      maxX,
      minZ,
      maxZ,
      cityWidth: maxX - minX,
      cityDepth: maxZ - minZ,
    }),
  });
}
