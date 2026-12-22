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
  readonly loopStats: {
    readonly totalLengthMeters: number;
    readonly bridgeCrossings: number;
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

  // Build shortest-path helper (Dijkstra) to stitch a real closed circuit on the OSM road graph
  // that crosses at least one real bridge over the Sabarmati River.
  const adj = new Map<number, { to: number; len: number; isBridge: boolean }[]>();
  for (const e of edges) {
    if (!adj.has(e.a)) adj.set(e.a, []);
    if (!adj.has(e.b)) adj.set(e.b, []);
    adj.get(e.a)!.push({ to: e.b, len: e.length, isBridge: e.isBridge });
    adj.get(e.b)!.push({ to: e.a, len: e.length, isBridge: e.isBridge });
  }

  const shortestPath = (start: number, goal: number): number[] | null => {
    const dist = new Map<number, number>();
    const prev = new Map<number, number>();
    const visited = new Set<number>();
    const queue: { id: number; d: number }[] = [{ id: start, d: 0 }];
    dist.set(start, 0);

    while (queue.length > 0) {
      queue.sort((u, v) => u.d - v.d);
      const cur = queue.shift()!;
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);
      if (cur.id === goal) break;
      for (const edge of adj.get(cur.id) || []) {
        const nd = cur.d + (edge as any).len;
        if (nd < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, nd);
          prev.set(edge.to, cur.id);
          queue.push({ id: edge.to, d: nd });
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

  // Pick 2 real bridge edges (north and south of center) to form a river-crossing circuit
  const bridgeEdges = edges.filter((e) => e.isBridge && nodes.has(e.a) && nodes.has(e.b));
  let loopPoints: Vec2[] = [];
  let bridgeCrossings = 0;

  if (bridgeEdges.length >= 2) {
    // Sort bridges by Z (north-south) and pick a northern and southern bridge
    const sorted = [...bridgeEdges].sort((e1, e2) => {
      const z1 = (nodes.get(e1.a)!.z + nodes.get(e1.b)!.z) * 0.5;
      const z2 = (nodes.get(e2.a)!.z + nodes.get(e2.b)!.z) * 0.5;
      return z1 - z2;
    });
    const northBridge = sorted[Math.floor(sorted.length * 0.2)];
    const southBridge = sorted[Math.floor(sorted.length * 0.8)];

    // West bank -> East bank on north bridge, then East bank -> West bank on south bridge
    const nA = nodes.get(northBridge.a)!;
    const nB = nodes.get(northBridge.b)!;
    const [nWest, nEast] = nA.x <= nB.x ? [nA.id, nB.id] : [nB.id, nA.id];

    const sA = nodes.get(southBridge.a)!;
    const sB = nodes.get(southBridge.b)!;
    const [sWest, sEast] = sA.x <= sB.x ? [sA.id, sB.id] : [sB.id, sA.id];

    const leg1 = shortestPath(nEast, sEast);
    const leg2 = shortestPath(sWest, nWest);

    if (leg1 && leg2 && leg1.length > 1 && leg2.length > 1) {
      const fullIds = [nWest, ...leg1, ...leg2];
      loopPoints = fullIds.map((id) => {
        const n = nodes.get(id)!;
        return { x: n.x, z: n.z };
      });
      bridgeCrossings = 2;
    }
  }

  // Fallback if bridges weren't connected in the same component: find largest connected road loop near center
  if (loopPoints.length < 4) {
    const waypoints: Vec2[] = [
      { x: -320, z: -240 },
      { x: 320, z: -240 },
      { x: 320, z: 240 },
      { x: -320, z: 240 },
    ];
    const snap = (w: Vec2): number | null => {
      let bestId: number | null = null;
      let bestD = Infinity;
      for (const n of nodes.values()) {
        if ((adj.get(n.id)?.length ?? 0) === 0) continue;
        const d = distSq(n, w);
        if (d < bestD) {
          bestD = d;
          bestId = n.id;
        }
      }
      return bestId;
    };
    const snapped = waypoints.map(snap).filter((id): id is number => id !== null);
    const stitched: number[] = [];
    for (let i = 0; i < snapped.length; i++) {
      const a = snapped[i];
      const b = snapped[(i + 1) % snapped.length];
      const seg = shortestPath(a, b);
      if (seg) {
        stitched.push(...(stitched.length === 0 ? seg : seg.slice(1)));
      }
    }
    loopPoints = stitched.map((id) => ({ x: nodes.get(id)!.x, z: nodes.get(id)!.z }));
  }

  // Ensure closed loop
  if (loopPoints.length >= 2) {
    const first = loopPoints[0];
    const last = loopPoints[loopPoints.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) > 1) {
      loopPoints.push({ x: first.x, z: first.z });
    }
  }

  let totalLengthMeters = 0;
  for (let i = 0; i < loopPoints.length - 1; i++) {
    totalLengthMeters += Math.hypot(
      loopPoints[i + 1].x - loopPoints[i].x,
      loopPoints[i + 1].z - loopPoints[i].z
    );
  }

  return {
    nodes,
    edges,
    bridgeSegments,
    pursuitLoop: { points: loopPoints },
    loopStats: {
      totalLengthMeters,
      bridgeCrossings,
      isClosed: loopPoints.length >= 4,
    },
  };
}
