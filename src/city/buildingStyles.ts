import * as THREE from 'three';
import type { BuildingStyle, ContributionDay } from '../types.ts';
import type { CityThemePalette } from './themes.ts';

export interface BuildingBuildResult {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  windowMaterials: THREE.MeshStandardMaterial[];
  baseMaterials: THREE.MeshStandardMaterial[];
}

export function createBuildingMesh(
  day: ContributionDay,
  height: number,
  style: BuildingStyle,
  palette: CityThemePalette
): BuildingBuildResult {
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const baseMaterials: THREE.MeshStandardMaterial[] = [];

  const bodyColor = palette.levelColors[day.level];
  const glow = palette.windowGlow[day.level];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.48,
    metalness: 0.18,
  });
  baseMaterials.push(bodyMat);

  const windowMat = new THREE.MeshStandardMaterial({
    color: glow.color,
    emissive: glow.color,
    emissiveIntensity: glow.intensity,
    roughness: 0.2,
    metalness: 0.4,
  });
  windowMaterials.push(windowMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    y: number,
    mat: THREE.Material,
    x = 0,
    z = 0
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { day };
    group.add(mesh);
    hitMeshes.push(mesh);
    return mesh;
  };

  // Plinth
  addBox(0.86, 0.1, 0.86, 0.05, bodyMat);

  if (style === 'tower') {
    addBox(0.72, height, 0.72, 0.1 + height / 2, bodyMat);
    const bands = Math.max(1, Math.floor(height / 0.7));
    for (let i = 0; i < bands; i++) {
      const wy = 0.35 + i * 0.65;
      if (wy < height) {
        addBox(0.75, 0.14, 0.75, wy, windowMat);
      }
    }
    addBox(0.56, 0.12, 0.56, 0.1 + height + 0.06, windowMat);
  } else if (style === 'spire') {
    const lowerH = height * 0.62;
    const midH = height * 0.28;
    const topH = Math.max(0.35, height * 0.22);
    addBox(0.76, lowerH, 0.76, 0.1 + lowerH / 2, bodyMat);
    addBox(0.78, 0.16, 0.78, 0.1 + lowerH * 0.55, windowMat);
    addBox(0.54, midH, 0.54, 0.1 + lowerH + midH / 2, bodyMat);
    addBox(0.56, 0.14, 0.56, 0.1 + lowerH + midH * 0.5, windowMat);
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.18, topH, 4), windowMat);
    needle.position.set(0, 0.1 + lowerH + midH + topH / 2, 0);
    needle.rotation.y = Math.PI / 4;
    needle.castShadow = true;
    needle.userData = { day };
    group.add(needle);
    hitMeshes.push(needle);
  } else if (style === 'terraced') {
    const t1 = height * 0.45;
    const t2 = height * 0.35;
    const t3 = height * 0.25;
    addBox(0.78, t1, 0.78, 0.1 + t1 / 2, bodyMat);
    addBox(0.58, t2, 0.58, 0.1 + t1 + t2 / 2, bodyMat, -0.06, -0.06);
    addBox(0.36, t3, 0.36, 0.1 + t1 + t2 + t3 / 2, windowMat, 0.08, 0.08);
  } else {
    const wingH = height * 0.9;
    addBox(0.28, wingH, 0.72, 0.1 + wingH / 2, bodyMat, -0.22, 0);
    addBox(0.28, wingH * 0.85, 0.72, 0.1 + (wingH * 0.85) / 2, bodyMat, 0.22, 0);
    if (wingH > 0.8) {
      addBox(0.46, 0.18, 0.26, 0.1 + wingH * 0.65, windowMat, 0, 0);
    }
  }

  return { group, hitMeshes, windowMaterials, baseMaterials };
}
