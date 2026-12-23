import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import { buildPolygonGeometry, buildRoadRibbonGeometry } from '../map/osmGeometry.ts';
import type { RealMapCityScene } from '../map/realMapScene.ts';
import { markerStateAt, type TheftScheduleEntry } from '../pursuit/timeline.ts';
import type { ThemeMode } from '../types.ts';
import type { BuiltCity } from './cityBuilder.ts';
import { buildModularOsmCityMeshes } from './modularFacades.ts';
import type { ProceduralTextureSet } from './textures.ts';
import { CITY_THEMES } from './themes.ts';

export function buildRealOsmLivingCity(
  sceneModel: RealMapCityScene,
  initialTheme: ThemeMode,
  textures: ProceduralTextureSet | null,
  assets: LoadedCityAssets | null
): BuiltCity {
  const root = new THREE.Group();
  const sceneryRoot = new THREE.Group();
  root.add(sceneryRoot);

  const { osmMap, mappedParcels, usedBuildingIds } = sceneModel;

  // 1. Continuous Horizon Terrain (no visible rectangular edges; fogged into HDRI)
  const groundMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'night' ? '#131822' : '#4b5563',
    map: assets?.concreteDiff ?? textures?.sidewalkMap ?? null,
    roughness: 0.92,
    metalness: 0.05,
  });
  const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(2800, 64), groundMat);
  groundDisc.rotation.x = -Math.PI / 2;
  groundDisc.position.y = -0.15;
  groundDisc.receiveShadow = true;
  sceneryRoot.add(groundDisc);

  // 2. Sabarmati River Polygons & Waterways (reflective dark water)
  const waterMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'night' ? '#071828' : '#0e4a6f',
    roughness: 0.08,
    metalness: 0.85,
    envMapIntensity: 1.4,
  });
  for (const wp of osmMap.waterPolygons) {
    const geom = buildPolygonGeometry(wp.points, 0, -0.08);
    if (geom) {
      const m = new THREE.Mesh(geom, waterMat);
      m.receiveShadow = true;
      sceneryRoot.add(m);
    }
  }
  for (const wl of osmMap.waterwayLines) {
    const geom = buildRoadRibbonGeometry(wl.points, wl.width ?? 120, -0.06);
    if (geom) {
      const m = new THREE.Mesh(geom, waterMat);
      m.receiveShadow = true;
      sceneryRoot.add(m);
    }
  }

  // 3. Parks & Green Spaces
  const parkMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'night' ? '#182b22' : '#2d5a3c',
    roughness: 0.94,
    metalness: 0.02,
  });
  const parkGeoms: THREE.BufferGeometry[] = [];
  for (const pk of osmMap.parks) {
    const geom = buildPolygonGeometry(pk.points, 0.08, -0.02);
    if (geom) parkGeoms.push(geom);
  }
  if (parkGeoms.length > 0) {
    const mergedParks = mergeGeometries(parkGeoms, false);
    if (mergedParks) {
      const m = new THREE.Mesh(mergedParks, parkMat);
      m.receiveShadow = true;
      sceneryRoot.add(m);
    }
    parkGeoms.forEach((g) => g.dispose());
  }

  // 4. Real OSM Road Ribbons & Wet-Asphalt Reflections + Bridges (merged for low draw calls)
  const roadMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'night' ? '#1c2028' : '#334155',
    map: assets?.asphaltDiff ?? textures?.roadMap ?? null,
    roughnessMap: assets?.asphaltRough ?? null,
    roughness: 0.36,
    metalness: 0.22,
    envMapIntensity: 1.1,
  });
  const bridgeDeckMat = new THREE.MeshStandardMaterial({
    color: initialTheme === 'night' ? '#2c3340' : '#475569',
    map: assets?.concreteDiff ?? null,
    roughness: 0.55,
    metalness: 0.28,
  });
  const laneMarkMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.6,
    metalness: 0.1,
  });

  const roadGeoms: THREE.BufferGeometry[] = [];
  const bridgeGeoms: THREE.BufferGeometry[] = [];
  const laneGeoms: THREE.BufferGeometry[] = [];

  for (const road of osmMap.roads) {
    const y = road.isBridge ? 0.45 : 0.03;
    const geom = buildRoadRibbonGeometry(road.points, road.width, y);
    if (geom) {
      if (road.isBridge) bridgeGeoms.push(geom);
      else roadGeoms.push(geom);
    }
    if (road.isDrivable && road.lanes >= 2) {
      const centerLine = buildRoadRibbonGeometry(road.points, 0.22, y + 0.015);
      if (centerLine) laneGeoms.push(centerLine);
    }
  }

  if (roadGeoms.length > 0) {
    const mergedRoads = mergeGeometries(roadGeoms, false);
    if (mergedRoads) {
      const m = new THREE.Mesh(mergedRoads, roadMat);
      m.receiveShadow = true;
      sceneryRoot.add(m);
    }
    roadGeoms.forEach((g) => g.dispose());
  }
  if (bridgeGeoms.length > 0) {
    const mergedBridges = mergeGeometries(bridgeGeoms, false);
    if (mergedBridges) {
      const m = new THREE.Mesh(mergedBridges, bridgeDeckMat);
      m.receiveShadow = true;
      m.castShadow = true;
      sceneryRoot.add(m);
    }
    bridgeGeoms.forEach((g) => g.dispose());
  }
  if (laneGeoms.length > 0) {
    const mergedLanes = mergeGeometries(laneGeoms, false);
    if (mergedLanes) {
      sceneryRoot.add(new THREE.Mesh(mergedLanes, laneMarkMat));
    }
    laneGeoms.forEach((g) => g.dispose());
  }

  // 5. Modular Facade Buildings (Data Layer + Scenery + Context Ring)
  const { dataGroup, sceneryGroup, interactiveMeshes, windowMaterial } = buildModularOsmCityMeshes(
    mappedParcels,
    osmMap.buildings,
    usedBuildingIds,
    initialTheme,
    assets
  );
  root.add(dataGroup);
  sceneryRoot.add(sceneryGroup);

  // 6. Fallback Instanced Trees ONLY when Poly Haven tree_small_02 glTF is not loaded (e.g. quality=low)
  const hasRealTreeGltf = Boolean(assets?.props?.['tree_small_02']);
  const treePositions: { x: number; z: number; scale: number }[] = hasRealTreeGltf
    ? []
    : osmMap.trees
        .filter((t) => Math.abs(t.x) >= 115)
        .map((t, i) => ({
          x: t.x,
          z: t.z,
          scale: 0.85 + ((i * 19) % 5) * 0.12,
        }));

  // Add deterministic avenue trees along major roads when OSM tree nodes are sparse
  for (let i = 0; !hasRealTreeGltf && i < osmMap.roads.length && treePositions.length < 320; i += 2) {
    const r = osmMap.roads[i];
    if (!r.isDrivable || r.isBridge || r.points.length < 2) continue;
    const a = r.points[0];
    const b = r.points[1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 12) continue;
    const nx = (-dz / len) * (r.width * 0.65 + 2.2);
    const nz = (dx / len) * (r.width * 0.65 + 2.2);
    const mx = (a.x + b.x) * 0.5 + nx;
    const mz = (a.z + b.z) * 0.5 + nz;
    if (Math.hypot(mx, mz) < 820 && Math.abs(mx) >= 115) {
      treePositions.push({ x: mx, z: mz, scale: 0.9 + ((i * 7) % 4) * 0.14 });
    }
  }

  if (treePositions.length > 0) {
    const trunkGeom = new THREE.CylinderGeometry(0.22, 0.34, 2.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b2d23', roughness: 0.95 });
    const canopyGeom = new THREE.DodecahedronGeometry(1.9, 1);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: initialTheme === 'night' ? '#1e3f2b' : '#2d6a4f',
      roughness: 0.85,
      metalness: 0.02,
    });
    const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, treePositions.length);
    const canopies = new THREE.InstancedMesh(canopyGeom, canopyMat, treePositions.length);
    canopies.castShadow = true;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < treePositions.length; i++) {
      const tp = treePositions[i];
      dummy.position.set(tp.x, 1.4 * tp.scale, tp.z);
      dummy.scale.set(tp.scale, tp.scale, tp.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, 3.6 * tp.scale, tp.z);
      dummy.scale.set(tp.scale * 1.15, tp.scale * 0.95, tp.scale * 1.15);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    sceneryRoot.add(trunks, canopies);
  }

  // Track empty-day marker meshes inside dataGroup for animation (visual only, data never altered)
  const emptyMarkerMeshes: THREE.Mesh[] = [];
  dataGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.userData?.isEmptyMarker) {
      emptyMarkerMeshes.push(obj);
    }
  });

  const updateEmptyMarkers = (t: number, schedule: ReadonlyMap<string, TheftScheduleEntry>) => {
    for (let i = 0; i < emptyMarkerMeshes.length; i++) {
      const m = emptyMarkerMeshes[i];
      const date = m.userData.date as string;
      const state = markerStateAt(date, t, schedule);
      if (state === 'robbed') {
        m.scale.setScalar(0.2);
        m.position.y = 0.25;
      } else if (state === 'stealing') {
        m.scale.setScalar(1.35);
        m.position.y = 2.0;
      } else {
        m.scale.setScalar(1);
        m.position.y = 0.95 + Math.sin(t * 2.2 + i) * 0.14;
        m.rotation.y = t * 1.2 + i;
      }
    }
  };

  const applyTheme = (mode: ThemeMode) => {
    const p = CITY_THEMES[mode];
    waterMat.color.set(mode === 'night' ? '#071828' : '#1b74a8');
    groundMat.color.set(mode === 'night' ? '#131822' : '#737d8c');
    roadMat.color.set(mode === 'night' ? '#1c2028' : '#404854');
    parkMat.color.set(mode === 'night' ? '#182b22' : '#2f7045');
    if (windowMaterial) {
      windowMaterial.color.set(mode === 'night' ? '#ffffff' : '#5b7d9c');
      windowMaterial.emissiveIntensity = mode === 'night' ? 0.72 : 0.0;
    }
    void p;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    dataLayerGroup: dataGroup,
    interactiveMeshes,
    applyTheme,
    updateEmptyMarkers,
    dispose,
  };
}
