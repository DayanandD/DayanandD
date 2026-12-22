export const COS_30 = Math.cos(Math.PI / 6); // ~0.8660254
export const SIN_30 = 0.5;

export const ISOMETRIC_CAMERA_DIRECTION = Object.freeze({ x: 1, y: 1, z: 1 });

export interface IsoViewport {
  readonly scale: number;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly height: number;
}

/**
 * True (1,1,1) isometric projection without shear.
 * +x goes down-right, +z goes down-left, +y goes up.
 */
export function projectIsoRaw(x: number, y: number, z: number): { u: number; v: number } {
  return {
    u: (x - z) * COS_30,
    v: (x + z) * SIN_30 - y,
  };
}

export function fitIsometricViewport(
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  width: number,
  height: number,
  maxBuildingHeight = 5.4,
  padding = { top: 48, right: 18, bottom: 26, left: 18 }
): IsoViewport {
  const corners = [
    projectIsoRaw(bounds.minX, 0, bounds.minZ),
    projectIsoRaw(bounds.maxX, 0, bounds.minZ),
    projectIsoRaw(bounds.minX, 0, bounds.maxZ),
    projectIsoRaw(bounds.maxX, 0, bounds.maxZ),
    projectIsoRaw(bounds.minX, maxBuildingHeight, bounds.minZ),
    projectIsoRaw(bounds.maxX, maxBuildingHeight, bounds.minZ),
    projectIsoRaw(bounds.minX, maxBuildingHeight, bounds.maxZ),
    projectIsoRaw(bounds.maxX, maxBuildingHeight, bounds.maxZ),
  ];

  const minU = Math.min(...corners.map((c) => c.u));
  const maxU = Math.max(...corners.map((c) => c.u));
  const minV = Math.min(...corners.map((c) => c.v));
  const maxV = Math.max(...corners.map((c) => c.v));

  const availW = Math.max(100, width - padding.left - padding.right);
  const availH = Math.max(100, height - padding.top - padding.bottom);

  const scale = Math.min(availW / Math.max(1, maxU - minU), availH / Math.max(1, maxV - minV));
  const originX = padding.left + availW / 2 - ((minU + maxU) / 2) * scale;
  const originY = padding.top + availH / 2 - ((minV + maxV) / 2) * scale;

  return Object.freeze({ scale, originX, originY, width, height });
}

export function projectToScreen(
  x: number,
  y: number,
  z: number,
  vp: IsoViewport
): { x: number; y: number } {
  const { u, v } = projectIsoRaw(x, y, z);
  return {
    x: vp.originX + u * vp.scale,
    y: vp.originY + v * vp.scale,
  };
}
