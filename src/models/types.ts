export type PartShape = 'box' | 'wedge' | 'cylinder' | 'prism';

export type PartAnimateTag =
  | 'wheel'
  | 'rotor'
  | 'tailRotor'
  | 'turret'
  | 'barrel'
  | 'lightBarRed'
  | 'lightBarBlue'
  | 'muzzle'
  | 'searchlight';

export interface ModelPart {
  readonly id: string;
  readonly shape: PartShape;
  /** Local offset in world units (vehicle faces +Z, +Y is up) */
  readonly position: readonly [number, number, number];
  /** [widthX, heightY, lengthZ] */
  readonly size: readonly [number, number, number];
  readonly color: string;
  readonly emissive?: string;
  readonly opacity?: number;
  readonly animate?: PartAnimateTag;
}

export type VehicleKind =
  | 'thief'
  | 'police'
  | 'tank'
  | 'policeHeli'
  | 'attackHeli';

export interface VehicleModelDef {
  readonly kind: VehicleKind;
  readonly label: string;
  readonly parts: readonly ModelPart[];
}
