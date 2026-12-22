import earcut from 'earcut';
import * as THREE from 'three';
import type { Vec2 } from './osmLoader.ts';

export function buildPolygonGeometry(
  points: readonly Vec2[],
  height = 0,
  yOffset = 0
): THREE.BufferGeometry | null {
  if (points.length < 3) return null;
  const flat: number[] = [];
  for (const p of points) {
    flat.push(p.x, p.z);
  }
  const indices = earcut(flat);
  if (indices.length === 0) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  // Top / flat face
  const topY = yOffset + height;
  for (let i = 0; i < indices.length; i += 3) {
    const a = points[indices[i]];
    const b = points[indices[i + 1]];
    const c = points[indices[i + 2]];
    // Ensure upward normal (CCW in XZ -> (b-a)x(c-a) has +Y or -Y; flip if needed)
    const crossY = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
    const tri = crossY >= 0 ? [a, b, c] : [a, c, b];
    for (const v of tri) {
      positions.push(v.x, topY, v.z);
      normals.push(0, 1, 0);
      uvs.push(v.x * 0.08, v.z * 0.08);
    }
  }

  // Extruded walls if height > 0
  if (height > 0.01) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = dz / len;
      const nz = -dx / len;

      // Two triangles per wall quad
      const p0 = [a.x, yOffset, a.z];
      const p1 = [b.x, yOffset, b.z];
      const p2 = [b.x, topY, b.z];
      const p3 = [a.x, topY, a.z];

      positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      for (let k = 0; k < 6; k++) normals.push(nx, 0, nz);
      uvs.push(0, 0, len * 0.12, 0, len * 0.12, height * 0.12, 0, 0, len * 0.12, height * 0.12, 0, height * 0.12);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeBoundingSphere();
  return geom;
}

export function buildRoadRibbonGeometry(
  points: readonly Vec2[],
  width: number,
  yOffset = 0.04
): THREE.BufferGeometry | null {
  if (points.length < 2) return null;
  const half = width * 0.5;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  let accLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const nx = (-dz / len) * half;
    const nz = (dx / len) * half;

    const aL = [a.x + nx, yOffset, a.z + nz];
    const aR = [a.x - nx, yOffset, a.z - nz];
    const bL = [b.x + nx, yOffset, b.z + nz];
    const bR = [b.x - nx, yOffset, b.z - nz];

    positions.push(...aL, ...bL, ...bR, ...aL, ...bR, ...aR);
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
    const v0 = accLen * 0.1;
    const v1 = (accLen + len) * 0.1;
    uvs.push(0, v0, 0, v1, 1, v1, 0, v0, 1, v1, 1, v0);
    accLen += len;
  }

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeBoundingSphere();
  return geom;
}
