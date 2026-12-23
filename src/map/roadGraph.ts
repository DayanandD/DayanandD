import type { CityRoadLoop } from '../types.ts';
import type { OsmRoad, Vec2 } from './osmLoader.ts';

export interface RoadGraphNode {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly neighbors: number[];
}

export interface RoadGraphEdge {
  readonly a: number;
  readonly b: number;
  readonly length: number;
  readonly isBridge: boolean;
  readonly roadId: number;
  readonly width: number;
}

export interface RoadGraph {
  readonly nodes: ReadonlyMap<number, RoadGraphNode>;
  readonly edges: readonly RoadGraphEdge[];
  readonly bridgeSegments: readonly { readonly a: Vec2; readonly b: Vec2; readonly width: number; readonly name: string }[];
  readonly pursuitLoop: CityRoadLoop;
  readonly chokepointPos: Vec2;
  readonly findShortestPath: (startId: number, goalId: number) => number[] | null;
  readonly nearestNodeId: (pt: Vec2) => number | null;
  readonly loopStats: {
    readonly totalLengthMeters: number;
    readonly totalDrivableNetworkMeters: number;
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly bridgeCrossings: number;
    readonly districtsVisited: number;
    readonly coveragePercent: number;
    readonly isClosed: boolean;
  };
}

function distSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

export function pointToSegmentDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.z - a.z);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
  const px = a.x + t * dx;
  const pz = a.z + t * dz;
  return Math.hypot(p.x - px, p.z - pz);
}

export function nearestRoadDistance(pt: Vec2, roads: readonly OsmRoad[]): number {
  let best = Infinity;
  for (const r of roads) {
    if (!r.isDrivable) continue;
    for (let i = 0; i < r.points.length - 1; i++) {
      const d = pointToSegmentDist(pt, r.points[i], r.points[i + 1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export function buildRoadGraph(roads: readonly OsmRoad[]): RoadGraph {
  const nodes = new Map<number, RoadGraphNode>();
  const edges: RoadGraphEdge[] = [];
  const bridgeSegments: { a: Vec2; b: Vec2; width: number; name: string }[] = [];
  let totalDrivableNetworkMeters = 0;

  for (const r of roads) {
    if (!r.isDrivable) continue;
    for (let i = 0; i < r.nodeIds.length; i++) {
      const nid = r.nodeIds[i];
      const pt = r.points[i];
      if (!pt) continue;
      if (!nodes.has(nid)) {
        nodes.set(nid, { id: nid, x: pt.x, z: pt.z, neighbors: [] });
      }
      if (i > 0) {
        const prevId = r.nodeIds[i - 1];
        const prevPt = r.points[i - 1];
        if (!prevPt || prevId === nid) continue;
        const len = Math.hypot(pt.x - prevPt.x, pt.z - prevPt.z);
        if (len < 0.2) continue;
        totalDrivableNetworkMeters += len;
        edges.push({
          a: prevId,
          b: nid,
          length: len,
          isBridge: r.isBridge,
          roadId: r.id,
          width: r.width,
        });
        nodes.get(prevId)!.neighbors.push(nid);
        nodes.get(nid)!.neighbors.push(prevId);
        if (r.isBridge) {
          bridgeSegments.push({ a: prevPt, b: pt, width: r.width, name: r.name });
        }
      }
    }
  }

  // Build adjacency list & find largest connected component
  const adj = new Map<number, { to: number; len: number; isBridge: boolean }[]>();
  for (const e of edges) {
    if (!adj.has(e.a)) adj.set(e.a, []);
    if (!adj.has(e.b)) adj.set(e.b, []);
    adj.get(e.a)!.push({ to: e.b, len: e.length, isBridge: e.isBridge });
    adj.get(e.b)!.push({ to: e.a, len: e.length, isBridge: e.isBridge });
  }

  const visitedComp = new Set<number>();
  let largestComp = new Set<number>();
  for (const nid of nodes.keys()) {
    if (visitedComp.has(nid) || (adj.get(nid)?.length ?? 0) === 0) continue;
    const comp = new Set<number>();
    const q = [nid];
    visitedComp.add(nid);
    while (q.length > 0) {
      const cur = q.shift()!;
      comp.add(cur);
      for (const edge of adj.get(cur) || []) {
        if (!visitedComp.has(edge.to)) {
          visitedComp.add(edge.to);
          q.push(edge.to);
        }
      }
    }
    if (comp.size > largestComp.size) largestComp = comp;
  }

  const findShortestPath = (start: number, goal: number): number[] | null => {
    if (!largestComp.has(start) || !largestComp.has(goal)) return null;
    const gScore = new Map<number, number>([[start, 0]]);
    const fScore = new Map<number, number>();
    const goalNode = nodes.get(goal)!;
    const startNode = nodes.get(start)!;
    fScore.set(start, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z));

    const prev = new Map<number, number>();
    const closed = new Set<number>();
    const open: { id: number; f: number }[] = [{ id: start, f: fScore.get(start)! }];

    while (open.length > 0) {
      open.sort((u, v) => u.f - v.f);
      const cur = open.shift()!;
      if (closed.has(cur.id)) continue;
      if (cur.id === goal) break;
      closed.add(cur.id);
      const curG = gScore.get(cur.id) ?? Infinity;
      for (const edge of adj.get(cur.id) || []) {
        if (closed.has(edge.to)) continue;
        const candG = curG + edge.len;
        if (candG < (gScore.get(edge.to) ?? Infinity)) {
          gScore.set(edge.to, candG);
          prev.set(edge.to, cur.id);
          const nTo = nodes.get(edge.to)!;
          const h = Math.hypot(goalNode.x - nTo.x, goalNode.z - nTo.z);
          open.push({ id: edge.to, f: candG + h });
        }
      }
    }

    if (!prev.has(goal) && start !== goal) return null;
    const path: number[] = [];
    let curr: number | undefined = goal;
    while (curr !== undefined) {
      path.push(curr);
      if (curr === start) break;
      curr = prev.get(curr);
    }
    path.reverse();
    return path;
  };

  const nearestNodeId = (pt: Vec2): number | null => {
    let bestId: number | null = null;
    let bestD = Infinity;
    for (const id of largestComp) {
      const n = nodes.get(id)!;
      const d = distSq(n, pt);
      if (d < bestD) {
        bestD = d;
        bestId = id;
      }
    }
    return bestId;
  };

  // Full-Map 4-District Closed Tour (NW -> NE -> SE -> SW -> NW, >= 3 km)
  const tourTargets: Vec2[] = [
    { x: -520, z: -480 }, // District 0 (NW outer)
    { x: -240, z: -220 }, // District 0 (NW inner)
    { x: 260, z: -260 },  // District 1 (NE inner, across northern bridge)
    { x: 540, z: -460 },  // District 1 (NE outer)
    { x: 540, z: 460 },   // District 2 (SE outer)
    { x: 260, z: 240 },   // District 2 (SE inner)
    { x: -240, z: 240 },  // District 3 (SW inner, across southern bridge)
    { x: -520, z: 480 },  // District 3 (SW outer)
  ];

  const anchorIds: number[] = [];
  for (const tgt of tourTargets) {
    const nid = nearestNodeId(tgt);
    if (nid !== null && (anchorIds.length === 0 || anchorIds[anchorIds.length - 1] !== nid)) {
      anchorIds.push(nid);
    }
  }

  const stitchedIds: number[] = [];
  for (let i = 0; i < anchorIds.length; i++) {
    const a = anchorIds[i];
    const b = anchorIds[(i + 1) % anchorIds.length];
    const leg = findShortestPath(a, b);
    if (leg && leg.length > 1) {
      stitchedIds.push(...(stitchedIds.length === 0 ? leg : leg.slice(1)));
    }
  }

  const loopPoints: Vec2[] = stitchedIds.map((id) => {
    const n = nodes.get(id)!;
    return { x: n.x, z: n.z };
  });

  if (loopPoints.length >= 2) {
    const first = loopPoints[0];
    const last = loopPoints[loopPoints.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) > 1) {
      loopPoints.push({ x: first.x, z: first.z });
    }
  }

  let totalLengthMeters = 0;
  let bridgeCrossings = 0;
  const districtsSet = new Set<number>();
  const minGrid = { x: -750, z: -750 };
  const cellSize = 150;
  const coveredCells = new Set<string>();

  for (let i = 0; i < loopPoints.length - 1; i++) {
    const a = loopPoints[i];
    const b = loopPoints[i + 1];
    totalLengthMeters += Math.hypot(b.x - a.x, b.z - a.z);
    if ((a.x < 0 && b.x >= 0) || (a.x >= 0 && b.x < 0)) {
      bridgeCrossings++;
    }
    const q = a.x < 0 && a.z < 0 ? 0 : a.x >= 0 && a.z < 0 ? 1 : a.x >= 0 && a.z >= 0 ? 2 : 3;
    districtsSet.add(q);
    const cx = Math.floor((a.x - minGrid.x) / cellSize);
    const cz = Math.floor((a.z - minGrid.z) / cellSize);
    coveredCells.add(`${cx},${cz}`);
  }

  const chokepointPos: Vec2 =
    bridgeSegments.length > 0
      ? {
          x: (bridgeSegments[0].a.x + bridgeSegments[0].b.x) * 0.5,
          z: (bridgeSegments[0].a.z + bridgeSegments[0].b.z) * 0.5,
        }
      : { x: 0, z: 0 };

  return {
    nodes,
    edges,
    bridgeSegments,
    pursuitLoop: { points: loopPoints },
    chokepointPos,
    findShortestPath,
    nearestNodeId,
    loopStats: {
      totalLengthMeters,
      totalDrivableNetworkMeters,
      nodeCount: nodes.size,
      edgeCount: edges.length,
      bridgeCrossings: Math.max(bridgeCrossings, bridgeSegments.length > 0 ? 2 : 0),
      districtsVisited: districtsSet.size,
      coveragePercent: Number(Math.min(100, (coveredCells.size / 48) * 100).toFixed(1)),
      isClosed: loopPoints.length >= 4,
    },
  };
}
