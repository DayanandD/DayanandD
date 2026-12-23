import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import { buildPolygonGeometry } from '../map/osmGeometry.ts';
import type { OsmBuilding, Vec2 } from '../map/osmLoader.ts';
import type { MappedOsmParcel } from '../map/parcelMapper.ts';
import type { ThemeMode } from '../types.ts';

export type EmptyDayStyle = 'vacant-lot' | 'construction-site';

export interface FacadeTemplate {
  readonly id: string;
  readonly label: string;
  readonly floorHeight: number;
  readonly bayWidth: number;
  readonly windowRatio: number;
  readonly wallColor: string;
  readonly trimColor: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly hasShopfront: boolean;
  readonly roofType: 'flat_parapet' | 'mechanical' | 'antenna' | 'water_tank';
  readonly useBrickTex?: boolean;
  readonly useConcreteTex?: boolean;
}

export const FACADE_TEMPLATES: readonly FacadeTemplate[] = [
  {
    id: 'brick_lowrise',
    label: 'Brick Low-Rise',
    floorHeight: 3.3,
    bayWidth: 3.2,
    windowRatio: 0.45,
    wallColor: '#5c3c34',
    trimColor: '#3a2d2b',
    roughness: 0.85,
    metalness: 0.06,
    hasShopfront: true,
    roofType: 'flat_parapet',
    useBrickTex: true,
  },
  {
    id: 'concrete_apartment',
    label: 'Concrete Apartment',
    floorHeight: 3.2,
    bayWidth: 3.5,
    windowRatio: 0.52,
    wallColor: '#4b5563',
    trimColor: '#334155',
    roughness: 0.78,
    metalness: 0.1,
    hasShopfront: false,
    roofType: 'water_tank',
    useConcreteTex: true,
  },
  {
    id: 'glass_office',
    label: 'Glass Office',
    floorHeight: 3.8,
    bayWidth: 3.0,
    windowRatio: 0.75,
    wallColor: '#243447',
    trimColor: '#1e293b',
    roughness: 0.28,
    metalness: 0.65,
    hasShopfront: true,
    roofType: 'mechanical',
  },
  {
    id: 'mixed_shopfront',
    label: 'Mixed-Use Shopfront',
    floorHeight: 3.4,
    bayWidth: 3.4,
    windowRatio: 0.55,
    wallColor: '#524b42',
    trimColor: '#2f2b26',
    roughness: 0.76,
    metalness: 0.12,
    hasShopfront: true,
    roofType: 'flat_parapet',
    useConcreteTex: true,
  },
  {
    id: 'courtyard_block',
    label: 'Courtyard Block',
    floorHeight: 3.2,
    bayWidth: 3.8,
    windowRatio: 0.48,
    wallColor: '#4a4e57',
    trimColor: '#2c3038',
    roughness: 0.8,
    metalness: 0.08,
    hasShopfront: false,
    roofType: 'water_tank',
    useBrickTex: true,
  },
  {
    id: 'sandstone_civic',
    label: 'Sandstone Civic',
    floorHeight: 3.7,
    bayWidth: 3.6,
    windowRatio: 0.42,
    wallColor: '#665a4c',
    trimColor: '#463d33',
    roughness: 0.82,
    metalness: 0.05,
    hasShopfront: true,
    roofType: 'flat_parapet',
    useConcreteTex: true,
  },
  {
    id: 'steel_corporate',
    label: 'Steel Corporate Tower',
    floorHeight: 3.9,
    bayWidth: 3.1,
    windowRatio: 0.72,
    wallColor: '#2c3849',
    trimColor: '#18202c',
    roughness: 0.35,
    metalness: 0.58,
    hasShopfront: true,
    roofType: 'antenna',
  },
  {
    id: 'terraced_midrise',
    label: 'Terraced Mid-Rise',
    floorHeight: 3.3,
    bayWidth: 3.4,
    windowRatio: 0.56,
    wallColor: '#464f59',
    trimColor: '#293038',
    roughness: 0.72,
    metalness: 0.15,
    hasShopfront: false,
    roofType: 'mechanical',
    useConcreteTex: true,
  },
  {
    id: 'waterfront_loft',
    label: 'Waterfront Loft',
    floorHeight: 3.6,
    bayWidth: 3.3,
    windowRatio: 0.64,
    wallColor: '#563c3a',
    trimColor: '#2a2224',
    roughness: 0.65,
    metalness: 0.22,
    hasShopfront: true,
    roofType: 'flat_parapet',
    useBrickTex: true,
  },
  {
    id: 'modern_tower',
    label: 'Modern Glass & Concrete',
    floorHeight: 3.7,
    bayWidth: 3.2,
    windowRatio: 0.68,
    wallColor: '#354152',
    trimColor: '#1c2430',
    roughness: 0.42,
    metalness: 0.45,
    hasShopfront: true,
    roofType: 'antenna',
  },
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function selectFacadeTemplate(seedKey: string, areaSqM: number): FacadeTemplate {
  const h = hashString(seedKey);
  if (areaSqM > 700 && h % 3 === 0) {
    return FACADE_TEMPLATES[4]; // courtyard_block
  }
  return FACADE_TEMPLATES[h % FACADE_TEMPLATES.length];
}

interface WindowInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  color: THREE.Color;
}

interface RoofPropInstance {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
  kind: 'ac' | 'tank' | 'antenna' | 'beacon';
  color?: THREE.Color;
}

export function buildModularOsmCityMeshes(
  parcels: readonly MappedOsmParcel[],
  sceneryBuildings: readonly OsmBuilding[],
  usedBuildingIds: ReadonlySet<number>,
  theme: ThemeMode,
  assets: LoadedCityAssets | null,
  emptyDayStyle: EmptyDayStyle = 'vacant-lot'
): {
  dataGroup: THREE.Group;
  sceneryGroup: THREE.Group;
  interactiveMeshes: THREE.Mesh[];
  materialsToUpdate: THREE.Material[];
  windowMaterial: THREE.MeshStandardMaterial | null;
} {
  const dataGroup = new THREE.Group();
  const sceneryGroup = new THREE.Group();
  const interactiveMeshes: THREE.Mesh[] = [];
  const materialsToUpdate: THREE.Material[] = [];

  // Shared materials per template (dimmer for scenery, slightly richer for data parcels)
  const dataMats = new Map<string, THREE.MeshStandardMaterial>();
  const sceneryMats = new Map<string, THREE.MeshStandardMaterial>();

  const getMat = (tpl: FacadeTemplate, isData: boolean): THREE.MeshStandardMaterial => {
    const cache = isData ? dataMats : sceneryMats;
    if (cache.has(tpl.id)) return cache.get(tpl.id)!;
    const baseCol = new THREE.Color(tpl.wallColor);
    baseCol.multiplyScalar(isData ? 1.45 : (theme === 'night' ? 1.05 : 1.15));
    const mat = new THREE.MeshStandardMaterial({
      color: baseCol,
      map: tpl.useBrickTex
        ? (assets?.brickDiff ?? null)
        : tpl.useConcreteTex
          ? (assets?.concreteDiff ?? null)
          : null,
      roughness: tpl.roughness,
      metalness: tpl.metalness,
      envMapIntensity: 1.25,
    });
    cache.set(tpl.id, mat);
    materialsToUpdate.push(mat);
    return mat;
  };

  const windowInstances: WindowInstance[] = [];
  const roofProps: RoofPropInstance[] = [];

  const warmColors = [
    new THREE.Color('#ffdca8'),
    new THREE.Color('#ffbe76'),
    new THREE.Color('#ffeaa7'),
  ];
  const coolColors = [
    new THREE.Color('#b8dcff'),
    new THREE.Color('#d6e8ff'),
    new THREE.Color('#9ec5e8'),
  ];
  const offColor = new THREE.Color('#141923');

  const populateBuildingDetails = (
    points: readonly Vec2[],
    centroid: Vec2,
    height: number,
    tpl: FacadeTemplate,
    seed: number,
    litRatio: number,
    isData: boolean,
    intensityLevel: number
  ) => {
    const floors = Math.max(1, Math.floor(height / tpl.floorHeight));
    // Sample facade windows along edges (limit per building for fast instancing)
    for (let e = 0; e < Math.min(points.length, 8); e++) {
      const a = points[e];
      const b = points[(e + 1) % points.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 2.0) continue;
      const rotY = Math.atan2(dx, dz);
      const nx = dz / edgeLen;
      const nz = -dx / edgeLen;
      const bays = Math.max(1, Math.min(6, Math.floor(edgeLen / tpl.bayWidth)));

      for (let fl = 0; fl < Math.min(floors, 14); fl++) {
        // Ground floor shopfront vs upper floor windows
        const y = fl * tpl.floorHeight + tpl.floorHeight * 0.52;
        for (let bay = 0; bay < bays; bay++) {
          const u = (bay + 0.5) / bays;
          const hVal = ((seed * 31 + e * 17 + fl * 13 + bay * 7) >>> 0) % 100;
          const isLit = hVal / 100 < litRatio;
          if (!isLit && !isData) continue; // Keep scenery window count lean

          const wx = a.x + dx * u + nx * 0.08;
          const wz = a.z + dz * u + nz * 0.08;
          const col = isLit
            ? (hVal % 4 === 0 ? coolColors[hVal % coolColors.length] : warmColors[hVal % warmColors.length])
            : offColor;

          windowInstances.push({
            x: wx,
            y,
            z: wz,
            rotY,
            w: Math.min(1.8, tpl.bayWidth * tpl.windowRatio),
            h: fl === 0 && tpl.hasShopfront ? tpl.floorHeight * 0.65 : tpl.floorHeight * 0.48,
            color: col,
          });
        }
      }
    }

    // Rooftop details
    if (tpl.roofType === 'mechanical' || tpl.roofType === 'flat_parapet') {
      roofProps.push({
        x: centroid.x + ((seed % 5) - 2) * 0.6,
        y: height + 0.6,
        z: centroid.z + (((seed >> 3) % 5) - 2) * 0.6,
        sx: 2.2,
        sy: 1.2,
        sz: 1.8,
        rotY: (seed % 4) * (Math.PI / 2),
        kind: 'ac',
      });
    } else if (tpl.roofType === 'water_tank') {
      roofProps.push({
        x: centroid.x,
        y: height + 0.9,
        z: centroid.z,
        sx: 1.6,
        sy: 1.8,
        sz: 1.6,
        rotY: 0,
        kind: 'tank',
      });
    } else if (tpl.roofType === 'antenna') {
      roofProps.push({
        x: centroid.x,
        y: height + 2.4,
        z: centroid.z,
        sx: 0.25,
        sy: 4.8,
        sz: 0.25,
        rotY: 0,
        kind: 'antenna',
      });
    }

    // Subtle rooftop intensity beacon ONLY on active contribution parcels
    if (isData && intensityLevel >= 2) {
      const beaconCol =
        intensityLevel >= 4
          ? new THREE.Color('#EF3340')
          : intensityLevel === 3
            ? new THREE.Color('#00E5FF')
            : new THREE.Color('#93C5FD');
      roofProps.push({
        x: centroid.x,
        y: height + 0.35,
        z: centroid.z,
        sx: 0.9,
        sy: 0.5,
        sz: 0.9,
        rotY: 0,
        kind: 'beacon',
        color: beaconCol,
      });
    }
  };

  // 1. Build 368 Contribution Parcels (Immutable Data Layer)
  const emptyLotMat = new THREE.MeshStandardMaterial({
    color: theme === 'night' ? '#262d38' : '#8b95a5',
    map: assets?.concreteDiff ?? null,
    roughness: 0.9,
    metalness: 0.05,
  });
  const markerMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF',
    emissive: '#00B4D8',
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.5,
  });

  const parapetMat = new THREE.MeshStandardMaterial({
    color: '#1e2530',
    roughness: 0.65,
    metalness: 0.35,
  });
  const podiumMat = new THREE.MeshStandardMaterial({
    color: '#2d3542',
    map: assets?.concreteDiff ?? null,
    roughness: 0.72,
    metalness: 0.15,
  });

  for (const parcel of parcels) {
    const tpl = selectFacadeTemplate(parcel.day.date, parcel.areaSqM);
    const seed = hashString(parcel.day.date);

    if (parcel.isEmpty) {
      // Quiet paved vacant lot / plaza with a small hoverable marker
      const padGeom = buildPolygonGeometry(parcel.footprint, 0.22, 0.02);
      if (padGeom) {
        const padMesh = new THREE.Mesh(padGeom, emptyLotMat);
        padMesh.receiveShadow = true;
        padMesh.userData = { plot: parcel, isEmptyPlot: true, emptyDayStyle };
        dataGroup.add(padMesh);
        interactiveMeshes.push(padMesh);
      }

      if (emptyDayStyle === 'construction-site') {
        const craneMast = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 5.5, 0.45),
          new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.6 })
        );
        craneMast.position.set(parcel.worldX, 2.75, parcel.worldZ);
        craneMast.userData = { plot: parcel, isEmptyMarker: true, date: parcel.day.date };
        dataGroup.add(craneMast);
      } else {
        const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.1, 8), markerMat);
        marker.position.set(parcel.worldX, 0.75, parcel.worldZ);
        marker.userData = { plot: parcel, isEmptyMarker: true, date: parcel.day.date };
        dataGroup.add(marker);
      }
    } else {
      // Finished, occupied building: ground-floor podium + main facade + roof parapet cornice
      const podiumH = Math.min(3.4, parcel.buildingHeight * 0.28);
      const podiumGeom = buildPolygonGeometry(parcel.footprint, podiumH, 0.05);
      if (podiumGeom) {
        const podiumMesh = new THREE.Mesh(podiumGeom, podiumMat);
        podiumMesh.castShadow = true;
        podiumMesh.receiveShadow = true;
        podiumMesh.userData = { plot: parcel, isFinishedBuilding: true };
        dataGroup.add(podiumMesh);
      }

      const mainH = Math.max(2.0, parcel.buildingHeight - podiumH);
      const bGeom = buildPolygonGeometry(parcel.footprint, mainH, 0.05 + podiumH);
      if (bGeom) {
        const mesh = new THREE.Mesh(bGeom, getMat(tpl, true));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { plot: parcel, isFinishedBuilding: true };
        dataGroup.add(mesh);
        interactiveMeshes.push(mesh);

        const parapetGeom = buildPolygonGeometry(parcel.footprint, 0.55, 0.05 + parcel.buildingHeight);
        if (parapetGeom) {
          const parapet = new THREE.Mesh(parapetGeom, parapetMat);
          parapet.castShadow = true;
          parapet.receiveShadow = true;
          dataGroup.add(parapet);
        }

        // Monotonic lit ratio: higher contribution intensity -> more lit windows
        const litRatio = 0.22 + parcel.day.level * 0.16;
        populateBuildingDetails(
          parcel.footprint,
          { x: parcel.worldX, z: parcel.worldZ },
          parcel.buildingHeight,
          tpl,
          seed,
          litRatio,
          true,
          parcel.day.level
        );
      }
    }
  }

  // 2. Build Scenery OSM Buildings (Core + Low-LOD Context Ring, merged by material)
  const contextMat = new THREE.MeshStandardMaterial({
    color: theme === 'night' ? '#1c222d' : '#64748b',
    roughness: 0.9,
    metalness: 0.05,
  });

  const sceneryBuckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const addSceneryGeom = (mat: THREE.Material, g: THREE.BufferGeometry) => {
    let arr = sceneryBuckets.get(mat);
    if (!arr) {
      arr = [];
      sceneryBuckets.set(mat, arr);
    }
    arr.push(g);
  };

  for (const b of sceneryBuildings) {
    if (usedBuildingIds.has(b.id)) continue;
    const geom = buildPolygonGeometry(b.points, b.height, 0.02);
    if (!geom) continue;

    if (b.isCore) {
      const tpl = selectFacadeTemplate(String(b.id), b.area);
      addSceneryGeom(getMat(tpl, false), geom);

      if (b.area > 80) {
        populateBuildingDetails(
          b.points,
          b.centroid,
          b.height,
          tpl,
          Math.abs(b.id),
          0.18,
          false,
          0
        );
      }
    } else {
      addSceneryGeom(contextMat, geom);
    }
  }

  for (const [mat, geoms] of sceneryBuckets) {
    if (geoms.length === 0) continue;
    const merged = mergeGeometries(geoms, false);
    if (merged) {
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = mat !== contextMat;
      m.receiveShadow = true;
      sceneryGroup.add(m);
    }
    geoms.forEach((g) => g.dispose());
  }

  // 3. Instanced Windows (with varied per-instance warm/cool/off colors)
  let windowMaterial: THREE.MeshStandardMaterial | null = null;
  if (windowInstances.length > 0) {
    const winGeom = new THREE.PlaneGeometry(1, 1);
    const winMat = new THREE.MeshStandardMaterial({
      color: theme === 'night' ? '#ffffff' : '#5b7d9c',
      emissive: '#ffffff',
      emissiveIntensity: theme === 'night' ? 0.72 : 0.0,
      roughness: 0.18,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });
    windowMaterial = winMat;
    const instWin = new THREE.InstancedMesh(winGeom, winMat, windowInstances.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < windowInstances.length; i++) {
      const w = windowInstances[i];
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(w.w, w.h, 1);
      dummy.updateMatrix();
      instWin.setMatrixAt(i, dummy.matrix);
      instWin.setColorAt(i, w.color);
    }
    instWin.instanceMatrix.needsUpdate = true;
    if (instWin.instanceColor) instWin.instanceColor.needsUpdate = true;
    sceneryGroup.add(instWin);
  }

  // 4. Instanced Rooftop Mechanical Units & Contribution Beacons
  const unitProps = roofProps.filter((p) => p.kind !== 'beacon');
  if (unitProps.length > 0) {
    const propGeom = new THREE.BoxGeometry(1, 1, 1);
    const propMat = new THREE.MeshStandardMaterial({
      color: '#374151',
      roughness: 0.7,
      metalness: 0.35,
    });
    const instProp = new THREE.InstancedMesh(propGeom, propMat, unitProps.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < unitProps.length; i++) {
      const p = unitProps[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      instProp.setMatrixAt(i, dummy.matrix);
    }
    instProp.instanceMatrix.needsUpdate = true;
    sceneryGroup.add(instProp);
  }

  const beaconProps = roofProps.filter((p) => p.kind === 'beacon');
  if (beaconProps.length > 0) {
    const bGeom = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffffff',
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.4,
    });
    const instBeacon = new THREE.InstancedMesh(bGeom, bMat, beaconProps.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < beaconProps.length; i++) {
      const p = beaconProps[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      instBeacon.setMatrixAt(i, dummy.matrix);
      if (p.color) instBeacon.setColorAt(i, p.color);
    }
    instBeacon.instanceMatrix.needsUpdate = true;
    if (instBeacon.instanceColor) instBeacon.instanceColor.needsUpdate = true;
    dataGroup.add(instBeacon);
  }

  return { dataGroup, sceneryGroup, interactiveMeshes, materialsToUpdate, windowMaterial };
}
