import * as THREE from 'three';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import type { ContributionDay } from '../types.ts';

export interface ArchitecturalBuildResult {
  readonly group: THREE.Group;
  readonly hitMeshes: THREE.Mesh[];
  readonly windowMaterials: THREE.MeshStandardMaterial[];
  readonly facadeMaterials: THREE.MeshStandardMaterial[];
}

const FACADE_PALETTES = [
  '#475569', // Slate concrete
  '#64748B', // Cool limestone
  '#78716C', // Warm stone
  '#7F4F42', // Terracotta brick
  '#52525B', // Charcoal steel
  '#94A3B8', // Light architectural concrete
  '#6B7280', // Urban grey
  '#57534E', // Sandstone
] as const;

export function createRealisticBuilding(
  day: ContributionDay,
  height: number,
  assets: LoadedCityAssets | null
): ArchitecturalBuildResult {
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const facadeMaterials: THREE.MeshStandardMaterial[] = [];

  const templateIdx = (day.weekIndex * 13 + day.weekday * 7 + day.count * 3) % 10;
  const useBrick = templateIdx === 2 || templateIdx === 7 || templateIdx === 8;
  const useGlassTower = templateIdx === 1 || templateIdx === 9;

  const baseColor = FACADE_PALETTES[templateIdx % FACADE_PALETTES.length];
  const facadeMat = new THREE.MeshStandardMaterial({
    color: useBrick ? '#A66353' : baseColor,
    map: useBrick ? (assets?.brickDiff ?? null) : (assets?.concreteDiff ?? null),
    roughness: useGlassTower ? 0.25 : 0.78,
    metalness: useGlassTower ? 0.45 : 0.12,
  });
  facadeMaterials.push(facadeMat);

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.4,
    metalness: 0.65,
  });

  // Varied per-window lighting (warm apartment, cool office, unlit dark glass)
  const warmMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.35 + day.level * 0.14,
    roughness: 0.15,
    metalness: 0.3,
  });
  const coolMat = new THREE.MeshStandardMaterial({
    color: '#E0F2FE',
    emissive: '#BAE6FD',
    emissiveIntensity: 0.25 + day.level * 0.12,
    roughness: 0.15,
    metalness: 0.35,
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.1,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  windowMaterials.push(warmMat, coolMat);

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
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

  // Ground-floor podium / plinth
  addBox(0.94, 0.16, 0.94, 0, 0.08, 0, frameMat);

  // Main architectural massing by template
  const bodyW = templateIdx === 5 ? 0.78 : 0.84;
  const bodyD = templateIdx === 5 ? 0.78 : 0.84;

  if (templateIdx === 6 || templateIdx === 4) {
    // Stepped commercial / civic setback
    const h1 = height * 0.55;
    const h2 = height * 0.45;
    addBox(bodyW, h1, bodyD, 0, 0.16 + h1 / 2, 0, facadeMat);
    addBox(bodyW * 0.74, h2, bodyD * 0.74, 0, 0.16 + h1 + h2 / 2, 0, facadeMat);
  } else if (templateIdx === 8) {
    // Twin courtyard wings + enclosed glass bridge
    addBox(0.32, height, 0.82, -0.24, 0.16 + height / 2, 0, facadeMat);
    addBox(0.32, height * 0.9, 0.82, 0.24, 0.16 + (height * 0.9) / 2, 0, facadeMat);
    if (height > 1.2) {
      addBox(0.24, 0.22, 0.34, 0, 0.16 + height * 0.6, 0, darkGlassMat);
    }
  } else {
    addBox(bodyW, height, bodyD, 0, 0.16 + height / 2, 0, facadeMat);
  }

  // Individual recessed/framed windows on front (+Z) & side (+X) facades with varied lighting
  const floors = Math.max(1, Math.min(8, Math.floor(height / 0.52)));
  const cols = 3;
  for (let f = 0; f < floors; f++) {
    const wy = 0.38 + f * (height / (floors + 0.3));
    if (wy > height - 0.12) break;

    for (let c = 0; c < cols; c++) {
      const offset = (c - 1) * 0.22;
      const hash = (day.weekIndex * 7 + day.weekday * 13 + f * 5 + c * 11) % 7;
      const litChance = day.level >= 3 ? 5 : day.level >= 2 ? 4 : 3;
      const wMat = hash >= litChance ? darkGlassMat : hash % 2 === 0 ? warmMat : coolMat;

      // Front & Back windows
      addBox(0.14, 0.24, 0.04, offset, wy, bodyD / 2 + 0.01, wMat);
      addBox(0.14, 0.24, 0.04, offset, wy, -bodyD / 2 - 0.01, wMat);
      // Left & Right windows
      addBox(0.04, 0.24, 0.14, bodyW / 2 + 0.01, wy, offset, wMat);
      addBox(0.04, 0.24, 0.14, -bodyW / 2 - 0.01, wy, offset, wMat);
    }

    // Balconies on residential/apartment templates
    if ((templateIdx === 0 || templateIdx === 3) && f % 2 === 1) {
      addBox(0.32, 0.05, 0.14, 0.15, wy - 0.12, bodyD / 2 + 0.07, frameMat);
    }
  }

  // Realistic rooftop details: parapet, HVAC unit, water tank, or antenna
  const roofY = 0.16 + height;
  addBox(bodyW + 0.04, 0.07, bodyD + 0.04, 0, roofY + 0.035, 0, frameMat);
  if (height > 1.2) {
    addBox(0.24, 0.16, 0.2, -0.16, roofY + 0.14, 0.12, frameMat); // HVAC unit
    if (templateIdx % 3 === 0) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 10), frameMat);
      tank.position.set(0.18, roofY + 0.18, -0.14);
      tank.userData = { day };
      group.add(tank);
      hitMeshes.push(tank);
    }
    if (day.level === 4) {
      addBox(0.03, 0.55, 0.03, 0, roofY + 0.34, 0, frameMat); // Subtle roof spire/antenna
    }
  }

  return { group, hitMeshes, windowMaterials, facadeMaterials };
}
