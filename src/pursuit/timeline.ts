import type { VehicleKind } from '../models/types.ts';
import type { CityPlotModel, CityRoadLoop, CitySceneModel } from '../types.ts';

export const LOOP_SECONDS = 50;

export type PursuitLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface VehiclePose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly driftAngle: number;
}

export interface PursuitUnitPose extends VehiclePose {
  readonly id: string;
  readonly kind: VehicleKind;
  readonly sirenPhase?: 'red' | 'blue';
  readonly turretYaw?: number;
  readonly rotorAngle?: number;
  readonly firing?: boolean;
  readonly hasSearchlight?: boolean;
}

export interface FiringEvent {
  readonly unitId: string;
  readonly originX: number;
  readonly originY: number;
  readonly originZ: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
  readonly color: string;
}

export interface SpeechLine {
  readonly level: PursuitLevel;
  readonly line: string;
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

export function pursuitLevelAt(t: number): PursuitLevel {
  const wt = wrapTime(t);
  if (wt < 3) return 0;
  if (wt < 11) return 1;
  if (wt < 19) return 2;
  if (wt < 27) return 3;
  if (wt < 35) return 4;
  if (wt < 43) return 5;
  if (wt < 45.5) return 3;
  if (wt < 47.5) return 1;
  return 0;
}

export function speechAt(t: number): SpeechLine | null {
  const wt = wrapTime(t);
  if (wt >= 3.5 && wt < 8.5) return { level: 1, line: 'Pull over. This is the police.' };
  if (wt >= 11.5 && wt < 16.5) return { level: 2, line: 'Armoured unit deployed.' };
  if (wt >= 19.5 && wt < 24.5) return { level: 3, line: 'Air support is overhead.' };
  if (wt >= 27.5 && wt < 32.5) return { level: 4, line: 'Air unit engaging road perimeter.' };
  if (wt >= 35.5 && wt < 41.5) return { level: 5, line: 'All units, maximum response.' };
  return null;
}

export function thiefPoseAt(t: number, loop: CityRoadLoop): VehiclePose {
  const wt = wrapTime(t);
  // 2 full laps per 50s loop so t=0 and t=50 match seamlessly
  const progress = (wt * 2) / LOOP_SECONDS;
  const sample = sampleClosedLoop(loop, progress);
  const driftAngle = sample.cornerFactor * Math.sin(progress * Math.PI * 16) * 0.22;
  return {
    x: sample.x,
    y: 0.02,
    z: sample.z,
    yaw: sample.yaw,
    speed: 1.0,
    driftAngle,
  };
}

export function unitsAt(t: number, sceneModel: CitySceneModel): readonly PursuitUnitPose[] {
  const wt = wrapTime(t);
  const level = pursuitLevelAt(wt);
  const thief = thiefPoseAt(wt, sceneModel.pursuitLoop);

  const units: PursuitUnitPose[] = [
    {
      id: 'thief-1',
      kind: 'thief',
      ...thief,
    },
  ];

  // Max 2.5 flashes/sec (<= 3 Hz photosensitivity safe)
  const sirenA: 'red' | 'blue' = Math.floor(wt * 2.5) % 2 === 0 ? 'red' : 'blue';
  const sirenB: 'red' | 'blue' = sirenA === 'red' ? 'blue' : 'red';

  // L1-L4: 2 Police Cruisers
  if (level >= 1 && level <= 4) {
    for (let i = 0; i < 2; i++) {
      const lag = 1.05 + i * 0.78 + Math.sin(wt * 0.6 + i) * 0.1;
      const p = sampleClosedLoop(sceneModel.pursuitLoop, (wrapTime(wt - lag) * 2) / LOOP_SECONDS);
      units.push({
        id: `police-${i + 1}`,
        kind: 'police',
        x: p.x,
        y: 0.02,
        z: p.z,
        yaw: p.yaw,
        speed: 0.96,
        driftAngle: p.cornerFactor * 0.12,
        sirenPhase: i === 0 ? sirenA : sirenB,
      });
    }
  }

  // L2-L5: Army Tank (turret tracks thief, fires in L2+)
  if (level >= 2) {
    const tankLag = 2.85;
    const tp = sampleClosedLoop(sceneModel.pursuitLoop, (wrapTime(wt - tankLag) * 2) / LOOP_SECONDS);
    const turretYaw = Math.atan2(thief.x - tp.x, thief.z - tp.z);
    const tankFiring = (wt >= 13 && wt <= 18.5 && Math.floor(wt * 1.5) % 3 === 0);
    units.push({
      id: 'tank-1',
      kind: 'tank',
      x: tp.x,
      y: 0.02,
      z: tp.z,
      yaw: tp.yaw,
      speed: 0.75,
      driftAngle: 0,
      turretYaw,
      firing: tankFiring,
    });
  }

  // Helicopters: L3 = 1 policeHeli; L4 = 1 policeHeli + 1 attackHeli; L5 = 2 policeHeli + 1 attackHeli
  const heliCount = level === 3 ? 1 : level === 4 ? 2 : level === 5 ? 3 : 0;
  for (let h = 0; h < heliCount; h++) {
    const isAttack = level >= 4 && h === 1;
    const offset = h * 0.28;
    const hp = sampleClosedLoop(sceneModel.helicopterLoop, wt / LOOP_SECONDS + offset);
    const attackFiring = isAttack && (Math.floor(wt * 2) % 3 === 0);
    units.push({
      id: isAttack ? 'attack-heli-1' : `police-heli-${h + 1}`,
      kind: isAttack ? 'attackHeli' : 'policeHeli',
      x: hp.x,
      y: 11.2 + h * 1.1 + Math.sin((wt / LOOP_SECONDS) * Math.PI * 2 + h) * 0.4,
      z: hp.z,
      yaw: isAttack ? Math.atan2(thief.x - hp.x, thief.z - hp.z) : hp.yaw,
      speed: 1.0,
      driftAngle: 0,
      rotorAngle: (wt / LOOP_SECONDS) * Math.PI * 60 + h,
      hasSearchlight: h === 0,
      firing: attackFiring,
    });
  }

  return units;
}

/**
 * Firing tracers always target a road point behind the thief (never an active contribution building).
 */
export function firingEventsAt(t: number, sceneModel: CitySceneModel): readonly FiringEvent[] {
  const wt = wrapTime(t);
  const units = unitsAt(wt, sceneModel);
  // Road target slightly behind thief so it is guaranteed on the road circuit
  const roadTarget = thiefPoseAt(wt - 0.14, sceneModel.pursuitLoop);
  const events: FiringEvent[] = [];

  for (const u of units) {
    if (!u.firing) continue;
    events.push({
      unitId: u.id,
      originX: u.x,
      originY: u.kind === 'tank' ? 1.18 : u.y + 0.5,
      originZ: u.z,
      targetX: roadTarget.x,
      targetY: 0.08,
      targetZ: roadTarget.z,
      color: u.kind === 'tank' ? '#FDE047' : '#EF3340',
    });
  }

  return events;
}

export function searchlightAt(t: number, pursuitLoop: CityRoadLoop): SearchlightState {
  const wt = wrapTime(t);
  const level = pursuitLevelAt(wt);
  const locked = level >= 3 && ((wt >= 21 && wt <= 25) || (wt >= 30 && wt <= 34) || (wt >= 37 && wt <= 42));
  const lag = locked ? 0.04 : 0.25;
  const thief = thiefPoseAt(wt - lag, pursuitLoop);

  return {
    targetX: thief.x + (locked ? 0 : Math.sin(wt * 1.8) * 0.8),
    targetZ: thief.z + (locked ? 0 : Math.cos(wt * 1.5) * 0.8),
    radius: locked ? 2.1 : 3.2,
    intensity: locked ? 1.0 : 0.65,
    locked,
  };
}

export function theftScheduleFor(
  plots: readonly CityPlotModel[],
  pursuitLoop: CityRoadLoop
): ReadonlyMap<string, TheftScheduleEntry> {
  const schedule = new Map<string, TheftScheduleEntry>();
  const samples = 160;
  const roadSamples = Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * 41.0 + 1.0;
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
  if (wt >= 47.5 || wt < entry.stolenAt) {
    return 'active';
  }
  if (wt < entry.stolenAt + 0.4) {
    return 'stealing';
  }
  return 'robbed';
}
