import { projectToScreen, type IsoViewport } from '../city/projection.ts';
import type { ModelPart, VehicleModelDef } from './types.ts';

export interface RenderPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly sirenPhase?: 'red' | 'blue';
  readonly firing?: boolean;
  readonly turretYaw?: number;
}

function rotateXZ(lx: number, lz: number, yaw: number): { dx: number; dz: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return {
    dx: lx * cos + lz * sin,
    dz: -lx * sin + lz * cos,
  };
}

function renderPartPolygons(
  part: ModelPart,
  pose: RenderPose,
  vp: IsoViewport
): { depth: number; svg: string } {
  if (part.animate === 'muzzle' && !pose.firing) {
    return { depth: 0, svg: '' };
  }

  const effectiveYaw =
    part.animate === 'turret' || part.animate === 'barrel' || part.animate === 'muzzle'
      ? pose.turretYaw ?? pose.yaw
      : pose.yaw;

  const [lx, ly, lz] = part.position;
  const [sx, sy, sz] = part.size;
  const hx = sx / 2;
  const hz = sz / 2;

  const centerRot = rotateXZ(lx, lz, effectiveYaw);
  const wx = pose.x + centerRot.dx;
  const wy = pose.y + ly;
  const wz = pose.z + centerRot.dz;

  let fill = part.color;
  let opacity = part.opacity ?? 1;
  if (part.animate === 'lightBarRed') {
    fill = pose.sirenPhase === 'red' ? '#EF3340' : '#450A0A';
  } else if (part.animate === 'lightBarBlue') {
    fill = pose.sirenPhase === 'blue' ? '#00E5FF' : '#082F49';
  }

  if (part.animate === 'rotor') {
    const c = projectToScreen(wx, wy, wz, vp);
    const rx = Math.max(8, (sx * 0.45) * vp.scale);
    const ry = rx * 0.52;
    return {
      depth: wx + wz + wy * 0.5,
      svg: `<ellipse cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" fill-opacity="${opacity}" stroke="#CBD5E1" stroke-opacity="0.5" stroke-width="0.9"/>`,
    };
  }

  const corners = [
    rotateXZ(lx - hx, lz - hz, effectiveYaw),
    rotateXZ(lx + hx, lz - hz, effectiveYaw),
    rotateXZ(lx + hx, lz + hz, effectiveYaw),
    rotateXZ(lx - hx, lz + hz, effectiveYaw),
  ];

  const b = corners.map((c) => projectToScreen(pose.x + c.dx, wy - sy / 2, pose.z + c.dz, vp));
  const t = corners.map((c) => projectToScreen(pose.x + c.dx, wy + sy / 2, pose.z + c.dz, vp));

  const topPts = t.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const sideAPts = `${t[2].x.toFixed(1)},${t[2].y.toFixed(1)} ${t[3].x.toFixed(1)},${t[3].y.toFixed(1)} ${b[3].x.toFixed(1)},${b[3].y.toFixed(1)} ${b[2].x.toFixed(1)},${b[2].y.toFixed(1)}`;
  const sideBPts = `${t[1].x.toFixed(1)},${t[1].y.toFixed(1)} ${t[2].x.toFixed(1)},${t[2].y.toFixed(1)} ${b[2].x.toFixed(1)},${b[2].y.toFixed(1)} ${b[1].x.toFixed(1)},${b[1].y.toFixed(1)}`;

  const opAttr = opacity < 1 ? ` fill-opacity="${opacity}"` : '';
  const svg =
    `<polygon points="${sideAPts}" fill="${fill}"${opAttr} stroke="#08090D" stroke-opacity="0.35" stroke-width="0.6"/>` +
    `<polygon points="${sideBPts}" fill="${fill}"${opAttr} stroke="#08090D" stroke-opacity="0.35" stroke-width="0.6"/>` +
    `<polygon points="${topPts}" fill="${fill}"${opAttr} stroke="#F8FAFC" stroke-opacity="0.22" stroke-width="0.5"/>`;

  return { depth: wx + wz + wy * 0.1, svg };
}

/**
 * Renders any declarative VehicleModelDef to depth-sorted isometric SVG polygons
 * using the shared src/city/projection.ts viewport.
 */
export function renderIsoModel(
  model: VehicleModelDef,
  pose: RenderPose,
  vp: IsoViewport
): string {
  const renderedParts = model.parts
    .map((part) => renderPartPolygons(part, pose, vp))
    .filter((p) => p.svg.length > 0)
    .sort((a, b) => a.depth - b.depth);

  return `<g data-model="${model.kind}">${renderedParts.map((p) => p.svg).join('')}</g>`;
}
