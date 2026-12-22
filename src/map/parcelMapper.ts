import type { BuildingStyle, CityPlotModel, ContributionDay } from '../types.ts';
import type { OsmBuilding, OsmRoad, Vec2 } from './osmLoader.ts';
import { nearestRoadDistance } from './roadGraph.ts';

export interface MappedOsmParcel extends CityPlotModel {
  readonly parcelId: number;
  readonly footprint: readonly Vec2[];
  readonly areaSqM: number;
  readonly roadDistanceM: number;
}

export interface ParcelMappingResult {
  readonly parcels: readonly MappedOsmParcel[];
  readonly usedBuildingIds: ReadonlySet<number>;
  readonly relaxedFilterUsed: boolean;
  readonly dataLayerHash: string;
}

const BUILDING_STYLES: readonly BuildingStyle[] = ['tower', 'spire', 'terraced', 'courtyard'];

export function computeBuildingHeightMeters(count: number): number {
  if (count <= 0) return 0;
  // Monotonic logarithmic scale in meters (realistic 10m to 78m urban scale)
  return Number((10 + Math.log2(count + 1) * 14.5).toFixed(2));
}

export function hilbertIndex(x: number, y: number, order = 6): number {
  let d = 0;
  let rx = 0;
  let ry = 0;
  let px = Math.max(0, Math.min((1 << order) - 1, Math.floor(x)));
  let py = Math.max(0, Math.min((1 << order) - 1, Math.floor(y)));

  for (let s = 1 << (order - 1); s > 0; s >>= 1) {
    rx = (px & s) > 0 ? 1 : 0;
    ry = (py & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        px = s - 1 - px;
        py = s - 1 - py;
      }
      const t = px;
      px = py;
      py = t;
    }
  }
  return d;
}

function selectStyleForDay(day: ContributionDay, area: number): BuildingStyle | null {
  if (day.count <= 0) return null;
  if (day.level >= 4) return 'spire';
  if (area > 600) return 'courtyard';
  return BUILDING_STYLES[(day.weekIndex + day.weekday) % BUILDING_STYLES.length];
}

export function computeDataLayerHash(plots: readonly CityPlotModel[]): string {
  // Deterministic 64-bit FNV-1a hex digest over immutable contribution + parcel geometry metadata
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (const p of plots) {
    const token = `${p.day.date}:${p.day.count}:${p.day.level}:${p.worldX.toFixed(2)}:${p.worldZ.toFixed(2)}:${p.buildingHeight.toFixed(2)}`;
    for (let i = 0; i < token.length; i++) {
      const c = token.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c ^ (i & 0xff);
      h2 = Math.imul(h2, 0x01000193);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function mapContributionsToOsmParcels(
  days: readonly ContributionDay[],
  buildings: readonly OsmBuilding[],
  roads: readonly OsmRoad[],
  coreRadiusMeters: number
): ParcelMappingResult {
  // Step 1: Strict filter (core radius, 35-12000 m², within 110m of a drivable road)
  const coreBuildings = buildings
    .filter((b) => b.isCore && b.area >= 35 && b.area <= 12000)
    .map((b) => ({ b, roadDist: nearestRoadDistance(b.centroid, roads) }));

  let candidates = coreBuildings.filter((item) => item.roadDist <= 110);
  let relaxedFilterUsed = false;

  // Step 2: Relax if fewer than days.length
  if (candidates.length < days.length) {
    relaxedFilterUsed = true;
    candidates = buildings
      .filter((b) => Math.hypot(b.centroid.x, b.centroid.z) <= coreRadiusMeters * 1.45 && b.area >= 20)
      .map((b) => ({ b, roadDist: nearestRoadDistance(b.centroid, roads) }));
  }

  // Deterministic ordering before quadrant assignment
  candidates.sort((a, b) => a.b.id - b.b.id);

  if (candidates.length < days.length) {
    throw new Error(
      `Insufficient real OSM parcels (${candidates.length}) for ${days.length} contribution days. Increase core radius.`
    );
  }

  // Normalize coordinates into [0, 63] for Hilbert space-filling curve
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const c of candidates) {
    minX = Math.min(minX, c.b.centroid.x);
    maxX = Math.max(maxX, c.b.centroid.x);
    minZ = Math.min(minZ, c.b.centroid.z);
    maxZ = Math.max(maxZ, c.b.centroid.z);
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);

  const quadrantOf = (pt: Vec2): 0 | 1 | 2 | 3 => {
    if (pt.x < 0 && pt.z < 0) return 0; // NW
    if (pt.x >= 0 && pt.z < 0) return 1; // NE
    if (pt.x >= 0 && pt.z >= 0) return 2; // SE
    return 3; // SW
  };

  // Bucket candidates into 4 spatial regions
  const buckets: [typeof candidates, typeof candidates, typeof candidates, typeof candidates] = [
    [],
    [],
    [],
    [],
  ];
  for (const item of candidates) {
    buckets[quadrantOf(item.b.centroid)].push(item);
  }

  // Sort each bucket by distance from center so we pick central hero parcels first
  for (const bucket of buckets) {
    bucket.sort(
      (a, b) =>
        Math.hypot(a.b.centroid.x, a.b.centroid.z) - Math.hypot(b.b.centroid.x, b.b.centroid.z) ||
        a.b.id - b.b.id
    );
  }

  // Partition days chronologically into 4 districts
  const totalDays = days.length;
  const districtSlices: [ContributionDay[], ContributionDay[], ContributionDay[], ContributionDay[]] = [
    [],
    [],
    [],
    [],
  ];
  for (let i = 0; i < totalDays; i++) {
    const dIdx = Math.min(3, Math.floor((i * 4) / totalDays)) as 0 | 1 | 2 | 3;
    districtSlices[dIdx].push(days[i]);
  }

  const usedIds = new Set<number>();
  const parcels: MappedOsmParcel[] = [];

  for (let dIdx = 0; dIdx < 4; dIdx++) {
    const needed = districtSlices[dIdx].length;
    const chosen: typeof candidates = [];

    // Take from primary quadrant first
    for (const item of buckets[dIdx]) {
      if (chosen.length >= needed) break;
      if (!usedIds.has(item.b.id)) {
        usedIds.add(item.b.id);
        chosen.push(item);
      }
    }

    // Borrow from neighboring quadrants if needed
    if (chosen.length < needed) {
      relaxedFilterUsed = true;
      for (let offset = 1; offset <= 3 && chosen.length < needed; offset++) {
        const q = (dIdx + offset) % 4;
        for (const item of buckets[q]) {
          if (chosen.length >= needed) break;
          if (!usedIds.has(item.b.id)) {
            usedIds.add(item.b.id);
            chosen.push(item);
          }
        }
      }
    }

    // Sort chosen parcels along 2D Hilbert curve so consecutive dates are spatial neighbors
    chosen.sort((a, b) => {
      const ha = hilbertIndex(
        ((a.b.centroid.x - minX) / spanX) * 63,
        ((a.b.centroid.z - minZ) / spanZ) * 63,
        6
      );
      const hb = hilbertIndex(
        ((b.b.centroid.x - minX) / spanX) * 63,
        ((b.b.centroid.z - minZ) / spanZ) * 63,
        6
      );
      return ha - hb || a.b.id - b.b.id;
    });

    for (let i = 0; i < districtSlices[dIdx].length; i++) {
      const day = districtSlices[dIdx][i];
      const item = chosen[i];
      const isEmpty = day.count <= 0;
      const buildingHeight = isEmpty ? 0 : computeBuildingHeightMeters(day.count);
      parcels.push({
        day,
        district: dIdx as 0 | 1 | 2 | 3,
        worldX: item.b.centroid.x,
        worldZ: item.b.centroid.z,
        buildingHeight,
        style: selectStyleForDay(day, item.b.area),
        isEmpty,
        isoDepth: item.b.centroid.x + item.b.centroid.z,
        parcelId: item.b.id,
        footprint: item.b.points,
        areaSqM: item.b.area,
        roadDistanceM: item.roadDist,
      });
    }
  }

  // Re-sort chronologically by original day order
  const dayOrder = new Map(days.map((d, idx) => [d.date, idx]));
  parcels.sort((a, b) => (dayOrder.get(a.day.date) ?? 0) - (dayOrder.get(b.day.date) ?? 0));

  const dataLayerHash = computeDataLayerHash(parcels);
  return {
    parcels,
    usedBuildingIds: usedIds,
    relaxedFilterUsed,
    dataLayerHash,
  };
}
