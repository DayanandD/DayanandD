import type { CityPlotModel, CityRoadLoop } from '../types.ts';

export const LOOP_SECONDS = 12;

export interface VehiclePose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly driftAngle: number;
}

export interface PolicePose extends VehiclePose {
  readonly sirenPhase: 'red' | 'blue';
}

export interface HelicopterPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly rotorAngle: number;
}

export interface SearchlightState {
  readonly targetX: number;
  readonly targetZ: number;
  readonly radius: number;
  readonly intensity: number;
  readonly locked: boolean;
}

export type MarkerVisualState = 'active' | 'stealing' | 'robbed';

export interface TheftScheduleEntry {
  readonly date: string;
  readonly worldX: number;
  readonly worldZ: number;
  readonly stolenAt: number;
}

function wrapTime(t: number): number {
  const m = t % LOOP_SECONDS;
  return m < 0 ? m + LOOP_SECONDS : m;
}

function sampleClosedLoop(
  loop: CityRoadLoop,
  progress01: number
): { x: number; z: number; yaw: number; cornerFactor: number } {
  const pts = loop.points;
  const n = pts.length;
  if (n === 0) return { x: 0, z: 0, yaw: 0, cornerFactor: 0 };
  if (n === 1) return { x: pts[0].x, z: pts[0].z, yaw: 0, cornerFactor: 0 };

  // Compute cumulative segment lengths
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    segLengths.push(len);
    totalLen += len;
  }

  const wrapped = ((progress01 % 1) + 1) % 1;
  let dist = wrapped * totalLen;

  for (let i = 0; i < n; i++) {
    const len = segLengths[i];
    if (dist <= len || i === n - 1) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const localT = len > 0 ? dist / len : 0;
      const x = a.x + (b.x - a.x) * localT;
      const z = a.z + (b.z - a.z) * localT;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const nearCorner = Math.min(localT, 1 - localT) < 0.18 ? 1 : 0;
      return { x, z, yaw, cornerFactor: nearCorner };
    }
    dist -= len;
  }

  return { x: pts[0].x, z: pts[0].z, yaw: 0, cornerFactor: 0 };
}

export function thiefPoseAt(t: number, loop: CityRoadLoop): VehiclePose {
  const wt = wrapTime(t);
  const progress = wt / LOOP_SECONDS;
  const sample = sampleClosedLoop(loop, progress);
  const driftAngle = sample.cornerFactor * Math.sin(progress * Math.PI * 12) * 0.22;
  return {
    x: sample.x,
    z: sample.z,
    yaw: sample.yaw,
    speed: 1.0,
    driftAngle,
  };
}

export function policePoseAt(index: number, t: number, loop: CityRoadLoop): PolicePose {
  const wt = wrapTime(t);
  // Staggered rubber-band spacing behind the thief
  const lagSeconds = 0.72 + index * 0.58 + Math.sin((wt / LOOP_SECONDS) * Math.PI * 2 + index) * 0.12;
  const progress = wrapTime(wt - lagSeconds) / LOOP_SECONDS;
  const sample = sampleClosedLoop(loop, progress);
  const sirenPhase = Math.floor(wt * 4 + index) % 2 === 0 ? 'red' : 'blue';

  return {
    x: sample.x,
    z: sample.z,
    yaw: sample.yaw,
    speed: 0.96,
    driftAngle: sample.cornerFactor * 0.12,
    sirenPhase,
  };
}

export function helicopterPoseAt(t: number, heliLoop: CityRoadLoop): HelicopterPose {
  const wt = wrapTime(t);
  const progress = wt / LOOP_SECONDS;
  const sample = sampleClosedLoop(heliLoop, progress);
  return {
    x: sample.x,
    y: 11.2 + Math.sin(progress * Math.PI * 2) * 0.45,
    z: sample.z,
    yaw: sample.yaw,
    rotorAngle: progress * Math.PI * 24,
  };
}

export function searchlightAt(
  t: number,
  pursuitLoop: CityRoadLoop
): SearchlightState {
  const wt = wrapTime(t);
  const locked = (wt >= 2.5 && wt <= 4.5) || (wt >= 8.5 && wt <= 10.5);
  const lag = locked ? 0.04 : 0.28;
  const thief = thiefPoseAt(wt - lag, pursuitLoop);

  return {
    targetX: thief.x + (locked ? 0 : Math.sin(wt * 2.1) * 0.9),
    targetZ: thief.z + (locked ? 0 : Math.cos(wt * 1.7) * 0.9),
    radius: locked ? 1.75 : 2.9,
    intensity: locked ? 1.0 : 0.65,
    locked,
  };
}

/**
 * Computes deterministic theft schedule ONLY for zero-contribution plots near the pursuit road.
 * Active contribution buildings (count > 0) are strictly excluded.
 */
export function theftScheduleFor(
  plots: readonly CityPlotModel[],
  pursuitLoop: CityRoadLoop
): ReadonlyMap<string, TheftScheduleEntry> {
  const schedule = new Map<string, TheftScheduleEntry>();
  const samples = 120;
  const roadSamples = Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * (LOOP_SECONDS * 0.78) + 0.4;
    return { t, pose: thiefPoseAt(t, pursuitLoop) };
  });

  for (const plot of plots) {
    if (!plot.isEmpty || plot.day.count !== 0) continue;

    let bestDist = Infinity;
    let bestT = -1;
    for (const s of roadSamples) {
      const d = Math.hypot(plot.worldX - s.pose.x, plot.worldZ - s.pose.z);
      if (d < bestDist) {
        bestDist = d;
        bestT = s.t;
      }
    }

    if (bestDist <= 2.9 && bestT >= 0) {
      schedule.set(plot.day.date, {
        date: plot.day.date,
        worldX: plot.worldX,
        worldZ: plot.worldZ,
        stolenAt: bestT,
      });
    }
  }

  return schedule;
}

export function markerStateAt(
  date: string,
  t: number,
  schedule: ReadonlyMap<string, TheftScheduleEntry>
): MarkerVisualState {
  const entry = schedule.get(date);
  if (!entry) return 'active';

  const wt = wrapTime(t);
  // Regrow smoothly before LOOP_SECONDS so state(0) === state(LOOP_SECONDS) === 'active'
  if (wt >= 10.6 || wt < entry.stolenAt) {
    return 'active';
  }
  if (wt < entry.stolenAt + 0.35) {
    return 'stealing';
  }
  return 'robbed';
}
