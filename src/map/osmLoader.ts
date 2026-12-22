import type { MapConfig } from './types.ts';

export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export interface OsmRoad {
  readonly id: number;
  readonly highway: string;
  readonly name: string;
  readonly lanes: number;
  readonly width: number;
  readonly isBridge: boolean;
  readonly isDrivable: boolean;
  readonly nodeIds: readonly number[];
  readonly points: readonly Vec2[];
}

export interface OsmBuilding {
  readonly id: number;
  readonly points: readonly Vec2[];
  readonly centroid: Vec2;
  readonly area: number;
  readonly height: number;
  readonly levels: number;
  readonly isCore: boolean;
  readonly tags: Readonly<Record<string, string>>;
}

export interface OsmPolygonFeature {
  readonly id: number;
  readonly points: readonly Vec2[];
  readonly isWaterwayLine?: boolean;
  readonly width?: number;
}

export interface OsmPointFeature {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly kind: 'tree' | 'signal' | 'crossing' | 'bus_stop';
}

export interface ParsedOsmMap {
  readonly areaName: string;
  readonly center: readonly [number, number];
  readonly coreRadiusMeters: number;
  readonly contextRadiusMeters: number;
  readonly roads: readonly OsmRoad[];
  readonly buildings: readonly OsmBuilding[];
  readonly waterPolygons: readonly OsmPolygonFeature[];
  readonly waterwayLines: readonly OsmPolygonFeature[];
  readonly parks: readonly OsmPolygonFeature[];
  readonly trees: readonly OsmPointFeature[];
  readonly signals: readonly OsmPointFeature[];
  readonly crossings: readonly OsmPointFeature[];
  readonly busStops: readonly OsmPointFeature[];
}

const EARTH_RADIUS_M = 6378137;
const DRIVABLE_HIGHWAYS = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'road',
  'motorway_link',
  'trunk_link',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

export function projectLatLon(
  lat: number,
  lon: number,
  centerLat: number,
  centerLon: number
): Vec2 {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const x = ((lon - centerLon) * Math.PI) / 180 * EARTH_RADIUS_M * cosLat;
  const z = -(((lat - centerLat) * Math.PI) / 180 * EARTH_RADIUS_M);
  return { x, z };
}

export function polygonArea(points: readonly Vec2[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) * 0.5;
}

export function polygonCentroid(points: readonly Vec2[]): Vec2 {
  if (points.length === 0) return { x: 0, z: 0 };
  let sx = 0;
  let sz = 0;
  for (const p of points) {
    sx += p.x;
    sz += p.z;
  }
  return { x: sx / points.length, z: sz / points.length };
}

function defaultRoadWidth(highway: string, lanesTag?: string): { lanes: number; width: number } {
  const parsedLanes = lanesTag ? parseInt(lanesTag, 10) : NaN;
  let lanes = Number.isFinite(parsedLanes) && parsedLanes > 0 ? parsedLanes : 2;
  if (!Number.isFinite(parsedLanes)) {
    if (highway.startsWith('primary') || highway.startsWith('trunk')) lanes = 4;
    else if (highway.startsWith('secondary')) lanes = 3;
    else if (highway.startsWith('tertiary')) lanes = 2;
    else if (highway === 'service' || highway === 'footway' || highway === 'path') lanes = 1;
  }
  const laneWidth = highway === 'footway' || highway === 'path' || highway === 'cycleway' ? 2.2 : 3.4;
  return { lanes, width: Math.max(2.4, lanes * laneWidth) };
}

function parseBuildingHeight(id: number, tags: Record<string, string>): { height: number; levels: number } {
  const rawHeight = tags.height ? parseFloat(tags.height) : NaN;
  const rawLevels = tags['building:levels'] ? parseInt(tags['building:levels'], 10) : NaN;
  if (Number.isFinite(rawHeight) && rawHeight > 2) {
    return { height: Math.min(rawHeight, 120), levels: Math.max(1, Math.round(rawHeight / 3.4)) };
  }
  if (Number.isFinite(rawLevels) && rawLevels > 0) {
    return { height: Math.min(rawLevels * 3.4, 120), levels: rawLevels };
  }
  // Deterministic fallback based on OSM way id
  const levels = 2 + (Math.abs(id) % 6);
  return { height: levels * 3.4, levels };
}

export function parseOsmSnapshot(rawJson: {
  meta?: { area?: string; center?: [number, number]; coreRadiusMeters?: number; contextRadiusMeters?: number };
  elements: any[];
}, configFallback?: MapConfig): ParsedOsmMap {
  const center: readonly [number, number] = rawJson.meta?.center ?? configFallback?.center ?? [23.0258, 72.5765];
  const coreRadiusMeters = rawJson.meta?.coreRadiusMeters ?? configFallback?.radiusMeters ?? 850;
  const contextRadiusMeters = rawJson.meta?.contextRadiusMeters ?? configFallback?.contextRadiusMeters ?? 2000;
  const areaName = rawJson.meta?.area ?? configFallback?.name ?? 'Sabarmati Riverfront, Ahmedabad';

  const nodeCoords = new Map<number, Vec2>();
  const trees: OsmPointFeature[] = [];
  const signals: OsmPointFeature[] = [];
  const crossings: OsmPointFeature[] = [];
  const busStops: OsmPointFeature[] = [];

  for (const el of rawJson.elements) {
    if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
      const pt = projectLatLon(el.lat, el.lon, center[0], center[1]);
      nodeCoords.set(el.id, pt);
      const tags = el.tags || {};
      if (tags.natural === 'tree') {
        trees.push({ id: el.id, x: pt.x, z: pt.z, kind: 'tree' });
      }
      if (tags.highway === 'traffic_signals') {
        signals.push({ id: el.id, x: pt.x, z: pt.z, kind: 'signal' });
      } else if (tags.highway === 'crossing') {
        crossings.push({ id: el.id, x: pt.x, z: pt.z, kind: 'crossing' });
      } else if (tags.highway === 'bus_stop') {
        busStops.push({ id: el.id, x: pt.x, z: pt.z, kind: 'bus_stop' });
      }
    }
  }

  const roads: OsmRoad[] = [];
  const buildings: OsmBuilding[] = [];
  const waterPolygons: OsmPolygonFeature[] = [];
  const waterwayLines: OsmPolygonFeature[] = [];
  const parks: OsmPolygonFeature[] = [];

  for (const el of rawJson.elements) {
    if (el.type !== 'way' || !Array.isArray(el.nodes) || el.nodes.length < 2) continue;
    const tags: Record<string, string> = el.tags || {};
    const points: Vec2[] = [];
    for (const nid of el.nodes) {
      const c = nodeCoords.get(nid);
      if (c) points.push(c);
    }
    if (points.length < 2) continue;

    if (tags.highway) {
      const { lanes, width } = defaultRoadWidth(tags.highway, tags.lanes);
      roads.push({
        id: el.id,
        highway: tags.highway,
        name: tags.name || tags.highway,
        lanes,
        width,
        isBridge: tags.bridge === 'yes' || tags.bridge === 'viaduct',
        isDrivable: DRIVABLE_HIGHWAYS.has(tags.highway),
        nodeIds: el.nodes,
        points,
      });
    }

    if (tags.building && points.length >= 3) {
      const area = polygonArea(points);
      if (area >= 12) {
        const centroid = polygonCentroid(points);
        const dist = Math.hypot(centroid.x, centroid.z);
        const { height, levels } = parseBuildingHeight(el.id, tags);
        buildings.push({
          id: el.id,
          points,
          centroid,
          area,
          height,
          levels,
          isCore: dist <= coreRadiusMeters + 60,
          tags,
        });
      }
    }

    if ((tags.natural === 'water' || tags.waterway === 'riverbank') && points.length >= 3) {
      waterPolygons.push({ id: el.id, points });
    } else if (tags.waterway === 'river' || tags.waterway === 'canal') {
      waterwayLines.push({
        id: el.id,
        points,
        isWaterwayLine: true,
        width: tags.waterway === 'river' ? 140 : 18,
      });
    }

    if (
      (tags.leisure === 'park' ||
        tags.landuse === 'grass' ||
        tags.landuse === 'recreation_ground' ||
        tags.landuse === 'park' ||
        tags.landuse === 'forest' ||
        tags.landuse === 'meadow') &&
      points.length >= 3
    ) {
      parks.push({ id: el.id, points });
    }
  }

  return {
    areaName,
    center,
    coreRadiusMeters,
    contextRadiusMeters,
    roads,
    buildings,
    waterPolygons,
    waterwayLines,
    parks,
    trees,
    signals,
    crossings,
    busStops,
  };
}
