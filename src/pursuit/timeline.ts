import type { VehicleKind } from '../models/types.ts';
import type { CityPlotModel, CityRoadLoop, CitySceneModel } from '../types.ts';

export const LOOP_SECONDS = 120;

export type PursuitLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface VehiclePose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly kmh: number;
  readonly driftAngle: number;
  readonly isBoosting?: boolean;
  readonly tyreSmoke?: boolean;
}

export interface PursuitUnitPose extends VehiclePose {
  readonly id: string;
  readonly kind: VehicleKind;
  readonly role?: 'chase' | 'flank' | 'roadblock' | 'chokepoint' | 'patrol';
  readonly sirenPhase?: 'red' | 'blue';
  readonly turretYaw?: number;
  readonly rotorAngle?: number;
  readonly firing?: boolean;
  readonly hasSearchlight?: boolean;
}

export interface RoadblockState {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface HazardState {
  readonly id: string;
  readonly kind: 'spike-strip';
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface PursuitOutcome {
  readonly phase: 'calm' | 'active' | 'cooldown' | 'escaped' | 'caught';
  readonly evadeProgress: number;
  readonly label: string;
  readonly pitContactActive: boolean;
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

function computeLoopLength(loop: CityRoadLoop): number {
  let total = 0;
  for (let i = 0; i < loop.points.length; i++) {
    const a = loop.points[i];
    const b = loop.points[(i + 1) % loop.points.length];
    total += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return total;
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
      const nearCorner = Math.min(localT, 1 - localT) < 0.2 ? 1 : 0;
      return { x, z, yaw, cornerFactor: nearCorner };
    }
    dist -= len;
  }

  return { x: pts[0].x, z: pts[0].z, yaw: 0, cornerFactor: 0 };
}

export function pursuitLevelAt(t: number): PursuitLevel {
  const wt = wrapTime(t);
  if (wt < 5) return 0;
  if (wt < 22) return 1;
  if (wt < 42) return 2;
  if (wt < 64) return 3;
  if (wt < 86) return 4;
  if (wt < 104) return 5;
  if (wt < 111) return 3;
  if (wt < 116) return 1;
  return 0;
}

export function pursuitOutcomeAt(t: number): PursuitOutcome {
  const wt = wrapTime(t);
  const pitContactActive = wt >= 84.0 && wt <= 85.8;
  if (wt < 5) {
    return { phase: 'calm', evadeProgress: 0, label: 'PATROL IDLE', pitContactActive: false };
  }
  if (wt < 104) {
    return {
      phase: 'active',
      evadeProgress: Math.min(0.65, (wt - 5) / 140),
      label: pitContactActive ? 'PIT CONTACT' : 'PURSUIT ACTIVE',
      pitContactActive,
    };
  }
  if (wt < 111) {
    return {
      phase: 'cooldown',
      evadeProgress: (wt - 104) / 7,
      label: 'COOLDOWN · EVADING',
      pitContactActive: false,
    };
  }
  if (wt < 116) {
    return {
      phase: 'escaped',
      evadeProgress: 1,
      label: 'ESCAPED',
      pitContactActive: false,
    };
  }
  return { phase: 'calm', evadeProgress: 0, label: 'AREA CLEAR', pitContactActive: false };
}

export function speechAt(t: number): SpeechLine | null {
  const wt = wrapTime(t);
  if (wt >= 6 && wt < 13) return { level: 1, line: 'Pull over. Suspect fleeing north-west.' };
  if (wt >= 23 && wt < 30) return { level: 2, line: 'Armoured unit holding bridge chokepoint.' };
  if (wt >= 43 && wt < 50) return { level: 3, line: 'Air support tracking across Sabarmati.' };
  if (wt >= 65 && wt < 72) return { level: 4, line: 'Roadblock and spike strip deployed ahead.' };
  if (wt >= 87 && wt < 94) return { level: 5, line: 'All units, box-in and maximum response.' };
  if (wt >= 111 && wt < 115.5) return { level: 1, line: 'Suspect evaded perimeter. Cooldown complete.' };
  return null;
}

export function thiefPoseAt(t: number, loop: CityRoadLoop): VehiclePose {
  const wt = wrapTime(t);
  // 1 full 6.29 km 4-district tour per 120s loop so t=0 and t=120 match seamlessly
  const progress = wt / LOOP_SECONDS;
  const sample = sampleClosedLoop(loop, progress);
  const driftAngle = sample.cornerFactor * Math.sin(progress * Math.PI * 24) * 0.24;
  const isBoosting = sample.cornerFactor === 0 && (Math.floor(wt / 9) % 3 === 1);
  const kmh = sample.cornerFactor ? 64 : isBoosting ? 152 : 112;

  return {
    x: sample.x,
    y: 0.04,
    z: sample.z,
    yaw: sample.yaw,
    speed: kmh / 112,
    kmh,
    driftAngle,
    isBoosting,
    tyreSmoke: sample.cornerFactor > 0 && wt >= 5 && wt < 111,
  };
}

export function roadblocksAt(t: number, sceneModel: CitySceneModel): readonly RoadblockState[] {
  const wt = wrapTime(t);
  const blocks: RoadblockState[] = [];
  if (wt >= 48 && wt <= 61) {
    const p = sampleClosedLoop(sceneModel.pursuitLoop, 56 / LOOP_SECONDS);
    blocks.push({ id: 'rb-1', x: p.x, z: p.z, yaw: p.yaw + Math.PI / 2, active: true });
  }
  if (wt >= 88 && wt <= 101) {
    const p = sampleClosedLoop(sceneModel.pursuitLoop, 96 / LOOP_SECONDS);
    blocks.push({ id: 'rb-2', x: p.x, z: p.z, yaw: p.yaw + Math.PI / 2, active: true });
  }
  return blocks;
}

export function hazardsAt(t: number, sceneModel: CitySceneModel): readonly HazardState[] {
  const wt = wrapTime(t);
  const hazards: HazardState[] = [];
  if (wt >= 66 && wt <= 77) {
    const p = sampleClosedLoop(sceneModel.pursuitLoop, 72 / LOOP_SECONDS);
    hazards.push({ id: 'spike-1', kind: 'spike-strip', x: p.x, z: p.z, yaw: p.yaw, active: true });
  }
  if (wt >= 92 && wt <= 102) {
    const p = sampleClosedLoop(sceneModel.pursuitLoop, 98 / LOOP_SECONDS);
    hazards.push({ id: 'spike-2', kind: 'spike-strip', x: p.x, z: p.z, yaw: p.yaw, active: true });
  }
  return hazards;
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

  // L1-L4: 2 Police Cruisers (chase + flanking)
  if (level >= 1 && level <= 4) {
    for (let i = 0; i < 2; i++) {
      const lag = 1.6 + i * 1.1 + Math.sin(wt * 0.5 + i) * 0.15;
      const p = sampleClosedLoop(sceneModel.pursuitLoop, wrapTime(wt - lag) / LOOP_SECONDS);
      const flankOffset = i === 1 ? 2.4 : 0;
      const nx = Math.cos(p.yaw) * flankOffset;
      const nz = -Math.sin(p.yaw) * flankOffset;
      units.push({
        id: `police-${i + 1}`,
        kind: 'police',
        role: i === 0 ? 'chase' : 'flank',
        x: p.x + nx,
        y: 0.04,
        z: p.z + nz,
        yaw: p.yaw,
        speed: 0.96,
        kmh: Math.round(thief.kmh * 0.96),
        driftAngle: p.cornerFactor * 0.12,
        sirenPhase: i === 0 ? sirenA : sirenB,
      });
    }
  }

  // Static roadblock cruisers
  const blocks = roadblocksAt(wt, sceneModel);
  blocks.forEach((rb, idx) => {
    units.push({
      id: `roadblock-cruiser-${idx + 1}`,
      kind: 'police',
      role: 'roadblock',
      x: rb.x,
      y: 0.04,
      z: rb.z,
      yaw: rb.yaw,
      speed: 0,
      kmh: 0,
      driftAngle: 0,
      sirenPhase: sirenA,
    });
  });

  // L2-L5: Army Tank holds bridge chokepoint and tracks thief
  if (level >= 2) {
    const choke = (sceneModel as any).roadGraph?.chokepointPos ?? sampleClosedLoop(sceneModel.pursuitLoop, 0.35);
    const turretYaw = Math.atan2(thief.x - choke.x, thief.z - choke.z);
    const tankFiring = wt >= 28 && wt <= 40 && Math.floor(wt * 1.4) % 3 === 0;
    units.push({
      id: 'tank-1',
      kind: 'tank',
      role: 'chokepoint',
      x: choke.x,
      y: 0.04,
      z: choke.z,
      yaw: 0,
      speed: 0,
      kmh: 0,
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
    const attackFiring = isAttack && Math.floor(wt * 2) % 3 === 0;
    units.push({
      id: isAttack ? 'attack-heli-1' : `police-heli-${h + 1}`,
      kind: isAttack ? 'attackHeli' : 'policeHeli',
      role: 'patrol',
      x: hp.x,
      y: 11.2 + h * 1.1 + Math.sin((wt / LOOP_SECONDS) * Math.PI * 2 + h) * 0.4,
      z: hp.z,
      yaw: isAttack ? Math.atan2(thief.x - hp.x, thief.z - hp.z) : hp.yaw,
      speed: 1.0,
      kmh: 135,
      driftAngle: 0,
      rotorAngle: (wt / LOOP_SECONDS) * Math.PI * 90 + h,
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
  const roadTarget = thiefPoseAt(wt - 0.25, sceneModel.pursuitLoop);
  const events: FiringEvent[] = [];

  for (const u of units) {
    if (!u.firing) continue;
    events.push({
      unitId: u.id,
      originX: u.x,
      originY: u.kind === 'tank' ? 2.8 : u.y + 0.5,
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
  const locked = level >= 3 && ((wt >= 46 && wt <= 58) || (wt >= 70 && wt <= 82) || (wt >= 90 && wt <= 102));
  const lag = locked ? 0.08 : 0.4;
  const thief = thiefPoseAt(wt - lag, pursuitLoop);

  return {
    targetX: thief.x + (locked ? 0 : Math.sin(wt * 1.6) * 2.5),
    targetZ: thief.z + (locked ? 0 : Math.cos(wt * 1.4) * 2.5),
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
  const totalLen = computeLoopLength(pursuitLoop);
  const stealRadius = totalLen > 500 ? 75 : 2.9;

  const samples = 240;
  const roadSamples = Array.from({ length: samples }, (_, i) => {
    const t = (i / samples) * 100.0 + 3.0;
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

    if (bestDist <= stealRadius && bestT >= 0) {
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
  if (wt >= 114 || wt < entry.stolenAt) {
    return 'active';
  }
  if (wt < entry.stolenAt + 0.6) {
    return 'stealing';
  }
  return 'robbed';
}
