import { mapContributionsToOsmParcels, type MappedOsmParcel } from '../map/parcelMapper.ts';
import { buildRoadGraph, type RoadGraph } from '../map/roadGraph.ts';
import type { ParsedOsmMap } from '../map/osmLoader.ts';
import type { CityBridgeModel, CitySceneModel, ContributionCalendarData } from '../types.ts';

export interface RealMapCityScene extends CitySceneModel {
  readonly isRealOsmMap: true;
  readonly osmMap: ParsedOsmMap;
  readonly roadGraph: RoadGraph;
  readonly mappedParcels: readonly MappedOsmParcel[];
  readonly usedBuildingIds: ReadonlySet<number>;
  readonly relaxedFilterUsed: boolean;
  readonly dataLayerHash: string;
}

export function buildRealMapCityScene(
  data: ContributionCalendarData,
  osmMap: ParsedOsmMap
): RealMapCityScene {
  const roadGraph = buildRoadGraph(osmMap.roads);
  const mapping = mapContributionsToOsmParcels(
    data.days,
    osmMap.buildings,
    osmMap.roads,
    osmMap.coreRadiusMeters
  );

  const weeklyTotals = new Array<number>(Math.max(1, data.totalWeeks)).fill(0);
  for (const day of data.days) {
    weeklyTotals[day.weekIndex] = (weeklyTotals[day.weekIndex] ?? 0) + day.count;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of mapping.parcels) {
    minX = Math.min(minX, p.worldX);
    maxX = Math.max(maxX, p.worldX);
    minZ = Math.min(minZ, p.worldZ);
    maxZ = Math.max(maxZ, p.worldZ);
  }
  const pad = 60;
  minX -= pad;
  maxX += pad;
  minZ -= pad;
  maxZ += pad;

  const bridges: CityBridgeModel[] = roadGraph.bridgeSegments.slice(0, 8).map((b, i) => ({
    id: `osm-bridge-${i}`,
    x: (b.a.x + b.b.x) * 0.5,
    z: (b.a.z + b.b.z) * 0.5,
    orientation: Math.abs(b.b.x - b.a.x) >= Math.abs(b.b.z - b.a.z) ? 'x' : 'z',
    length: Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z),
    width: b.width,
  }));

  const loopPts = roadGraph.pursuitLoop.points;
  const heliPts = [
    { x: -560, z: -500 },
    { x: 0, z: -560 },
    { x: 560, z: -480 },
    { x: 580, z: 0 },
    { x: 540, z: 500 },
    { x: 0, z: 560 },
    { x: -540, z: 480 },
    { x: -580, z: 0 },
    { x: -560, z: -500 },
  ];

  return {
    isRealOsmMap: true,
    sourceData: data,
    totalWeeks: data.totalWeeks,
    plots: mapping.parcels,
    emptyContributionDays: mapping.parcels.filter((p) => p.isEmpty),
    weeklyTotals,
    bridges,
    pursuitLoop: roadGraph.pursuitLoop,
    helicopterLoop: {
      points: heliPts.length >= 4 ? heliPts : loopPts,
    },
    bounds: {
      minX,
      maxX,
      minZ,
      maxZ,
      cityWidth: Math.max(200, maxX - minX),
      cityDepth: Math.max(200, maxZ - minZ),
    },
    osmMap,
    roadGraph,
    mappedParcels: mapping.parcels,
    usedBuildingIds: mapping.usedBuildingIds,
    relaxedFilterUsed: mapping.relaxedFilterUsed,
    dataLayerHash: mapping.dataLayerHash,
  };
}
