import type { VehicleKind, VehicleModelDef } from './types.ts';

/**
 * Stylised oversize low-poly vehicle definitions (~3 plots for cars, ~4 for tank, ~5 for helicopters).
 * Original procedural artwork only — no real brands, insignia, or external assets.
 */

export const THIEF_CAR_MODEL: VehicleModelDef = {
  kind: 'thief',
  label: 'Getaway Coupe',
  parts: [
    // Neon underglow & speed streak
    { id: 'underglow', shape: 'box', position: [0, 0.04, 0], size: [1.55, 0.05, 3.3], color: '#EF3340', emissive: '#EF3340', opacity: 0.55 },
    { id: 'streak', shape: 'box', position: [0, 0.18, -2.25], size: [0.95, 0.06, 1.3], color: '#00E5FF', emissive: '#00E5FF', opacity: 0.45 },
    // Main low wedge body
    { id: 'chassis', shape: 'box', position: [0, 0.34, 0], size: [1.4, 0.42, 3.2], color: '#27272A' },
    { id: 'nose', shape: 'wedge', position: [0, 0.38, 1.35], size: [1.36, 0.34, 0.75], color: '#EF3340' },
    // Glass cabin
    { id: 'cabin', shape: 'box', position: [0, 0.7, -0.15], size: [1.1, 0.34, 1.45], color: '#00E5FF', emissive: '#00E5FF', opacity: 0.78 },
    // Spoiler
    { id: 'spoiler', shape: 'box', position: [0, 0.72, -1.45], size: [1.38, 0.1, 0.28], color: '#EF3340', emissive: '#EF3340' },
    // Headlights & tail lights
    { id: 'hl-l', shape: 'box', position: [-0.46, 0.36, 1.62], size: [0.28, 0.12, 0.08], color: '#F8FAFC', emissive: '#F8FAFC' },
    { id: 'hl-r', shape: 'box', position: [0.46, 0.36, 1.62], size: [0.28, 0.12, 0.08], color: '#F8FAFC', emissive: '#F8FAFC' },
    { id: 'tl-l', shape: 'box', position: [-0.46, 0.38, -1.62], size: [0.3, 0.12, 0.08], color: '#EF3340', emissive: '#EF3340' },
    { id: 'tl-r', shape: 'box', position: [0.46, 0.38, -1.62], size: [0.3, 0.12, 0.08], color: '#EF3340', emissive: '#EF3340' },
    // 4 Wheels
    { id: 'w-fl', shape: 'cylinder', position: [-0.72, 0.22, 0.98], size: [0.24, 0.44, 0.44], color: '#27272A', animate: 'wheel' },
    { id: 'w-fr', shape: 'cylinder', position: [0.72, 0.22, 0.98], size: [0.24, 0.44, 0.44], color: '#27272A', animate: 'wheel' },
    { id: 'w-rl', shape: 'cylinder', position: [-0.72, 0.22, -0.98], size: [0.24, 0.44, 0.44], color: '#27272A', animate: 'wheel' },
    { id: 'w-rr', shape: 'cylinder', position: [0.72, 0.22, -0.98], size: [0.24, 0.44, 0.44], color: '#27272A', animate: 'wheel' },
  ],
};

export const POLICE_CRUISER_MODEL: VehicleModelDef = {
  kind: 'police',
  label: 'Patrol Cruiser',
  parts: [
    // Two-tone body
    { id: 'hull-dark', shape: 'box', position: [0, 0.36, 0], size: [1.44, 0.46, 3.25], color: '#1E293B' },
    { id: 'doors-white', shape: 'box', position: [0, 0.38, -0.05], size: [1.48, 0.42, 1.35], color: '#F8FAFC' },
    // Cabin
    { id: 'cabin', shape: 'box', position: [0, 0.76, -0.1], size: [1.18, 0.38, 1.5], color: '#38BDF8', emissive: '#0284C7', opacity: 0.78 },
    // Light bar (separate red and blue lenses)
    { id: 'lb-red', shape: 'box', position: [-0.3, 1.0, -0.08], size: [0.46, 0.14, 0.28], color: '#EF3340', emissive: '#EF3340', animate: 'lightBarRed' },
    { id: 'lb-blue', shape: 'box', position: [0.3, 1.0, -0.08], size: [0.46, 0.14, 0.28], color: '#00E5FF', emissive: '#00E5FF', animate: 'lightBarBlue' },
    // Headlights
    { id: 'hl-l', shape: 'box', position: [-0.46, 0.38, 1.64], size: [0.26, 0.12, 0.08], color: '#FEF08A', emissive: '#FEF08A' },
    { id: 'hl-r', shape: 'box', position: [0.46, 0.38, 1.64], size: [0.26, 0.12, 0.08], color: '#FEF08A', emissive: '#FEF08A' },
    // 4 Wheels
    { id: 'w-fl', shape: 'cylinder', position: [-0.74, 0.24, 1.0], size: [0.24, 0.46, 0.46], color: '#18181B', animate: 'wheel' },
    { id: 'w-fr', shape: 'cylinder', position: [0.74, 0.24, 1.0], size: [0.24, 0.46, 0.46], color: '#18181B', animate: 'wheel' },
    { id: 'w-rl', shape: 'cylinder', position: [-0.74, 0.24, -1.0], size: [0.24, 0.46, 0.46], color: '#18181B', animate: 'wheel' },
    { id: 'w-rr', shape: 'cylinder', position: [0.74, 0.24, -1.0], size: [0.24, 0.46, 0.46], color: '#18181B', animate: 'wheel' },
  ],
};

export const ARMY_TANK_MODEL: VehicleModelDef = {
  kind: 'tank',
  label: 'Armoured Unit',
  parts: [
    // Two track units
    { id: 'track-l', shape: 'box', position: [-0.95, 0.34, 0], size: [0.55, 0.64, 4.1], color: '#1F2421' },
    { id: 'track-r', shape: 'box', position: [0.95, 0.34, 0], size: [0.55, 0.64, 4.1], color: '#1F2421' },
    // Road wheels
    { id: 'rw-l1', shape: 'cylinder', position: [-1.05, 0.26, 1.25], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    { id: 'rw-l2', shape: 'cylinder', position: [-1.05, 0.26, 0], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    { id: 'rw-l3', shape: 'cylinder', position: [-1.05, 0.26, -1.25], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    { id: 'rw-r1', shape: 'cylinder', position: [1.05, 0.26, 1.25], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    { id: 'rw-r2', shape: 'cylinder', position: [1.05, 0.26, 0], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    { id: 'rw-r3', shape: 'cylinder', position: [1.05, 0.26, -1.25], size: [0.16, 0.46, 0.46], color: '#3F4641', animate: 'wheel' },
    // Hull
    { id: 'hull', shape: 'box', position: [0, 0.56, 0], size: [1.65, 0.58, 3.85], color: '#4D5D48' },
    { id: 'accent', shape: 'box', position: [0, 0.87, -0.6], size: [1.2, 0.08, 1.2], color: '#F59E0B' },
    // Turret + Barrel + Muzzle flash
    { id: 'turret', shape: 'box', position: [0, 1.12, -0.1], size: [1.28, 0.52, 1.65], color: '#61725B', animate: 'turret' },
    { id: 'barrel', shape: 'box', position: [0, 1.14, 1.65], size: [0.22, 0.22, 2.2], color: '#27272A', animate: 'barrel' },
    { id: 'muzzle', shape: 'prism', position: [0, 1.14, 2.85], size: [0.42, 0.42, 0.5], color: '#FDE047', emissive: '#F97316', animate: 'muzzle' },
  ],
};

export const POLICE_HELICOPTER_MODEL: VehicleModelDef = {
  kind: 'policeHeli',
  label: 'Patrol Helicopter',
  parts: [
    // Skids
    { id: 'skid-l', shape: 'box', position: [-0.65, 0.1, 0.2], size: [0.12, 0.1, 2.6], color: '#334155' },
    { id: 'skid-r', shape: 'box', position: [0.65, 0.1, 0.2], size: [0.12, 0.1, 2.6], color: '#334155' },
    // Fuselage & glass nose
    { id: 'fuselage', shape: 'box', position: [0, 0.65, 0.2], size: [1.25, 0.92, 2.7], color: '#0F172A' },
    { id: 'nose', shape: 'wedge', position: [0, 0.62, 1.68], size: [1.14, 0.72, 0.95], color: '#00E5FF', emissive: '#0284C7', opacity: 0.82 },
    // Tail boom & tail rotor
    { id: 'boom', shape: 'box', position: [0, 0.76, -2.0], size: [0.34, 0.34, 2.3], color: '#1E293B' },
    { id: 'tail-fin', shape: 'box', position: [0, 1.08, -3.05], size: [0.14, 0.75, 0.48], color: '#EF3340', emissive: '#EF3340' },
    { id: 'tail-rotor', shape: 'box', position: [0.16, 1.12, -3.05], size: [0.06, 0.88, 0.14], color: '#CBD5E1', animate: 'tailRotor' },
    // Main rotor
    { id: 'rotor', shape: 'cylinder', position: [0, 1.32, 0.2], size: [4.6, 0.06, 4.6], color: '#94A3B8', opacity: 0.36, animate: 'rotor' },
    // Belly searchlight
    { id: 'searchlight', shape: 'cylinder', position: [0, 0.16, 1.1], size: [0.36, 0.18, 0.36], color: '#E0F2FE', emissive: '#00E5FF', animate: 'searchlight' },
  ],
};

export const ATTACK_HELICOPTER_MODEL: VehicleModelDef = {
  kind: 'attackHeli',
  label: 'Tactical Helicopter',
  parts: [
    ...POLICE_HELICOPTER_MODEL.parts.map((p) =>
      p.id === 'fuselage' ? { ...p, color: '#1F2430' } : p
    ),
    // Weapon pylons + muzzle flash
    { id: 'pylon-l', shape: 'box', position: [-0.95, 0.56, 0.25], size: [0.75, 0.14, 0.42], color: '#334155' },
    { id: 'pylon-r', shape: 'box', position: [0.95, 0.56, 0.25], size: [0.75, 0.14, 0.42], color: '#334155' },
    { id: 'muzzle', shape: 'prism', position: [0.95, 0.52, 0.9], size: [0.36, 0.36, 0.48], color: '#FDE047', emissive: '#EF3340', animate: 'muzzle' },
  ],
};

export const VEHICLE_MODELS: Record<VehicleKind, VehicleModelDef> = {
  thief: THIEF_CAR_MODEL,
  police: POLICE_CRUISER_MODEL,
  tank: ARMY_TANK_MODEL,
  policeHeli: POLICE_HELICOPTER_MODEL,
  attackHeli: ATTACK_HELICOPTER_MODEL,
};
