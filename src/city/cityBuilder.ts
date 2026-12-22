import * as THREE from 'three';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import { markerStateAt, type TheftScheduleEntry } from '../pursuit/timeline.ts';
import type { CitySceneModel, ThemeMode } from '../types.ts';
import { createRealisticBuilding } from './architectureTemplates.ts';
import { buildRealOsmLivingCity } from './realMapBuilder.ts';
import { CANAL_HALF_WIDTH } from './sceneModel.ts';
import type { ProceduralTextureSet } from './textures.ts';
import { CITY_THEMES } from './themes.ts';

export interface BuiltCity {
  readonly root: THREE.Group;
  readonly dataLayerGroup: THREE.Group;
  readonly interactiveMeshes: THREE.Mesh[];
  applyTheme: (mode: ThemeMode) => void;
  updateEmptyMarkers: (t: number, schedule: ReadonlyMap<string, TheftScheduleEntry>) => void;
  dispose: () => void;
}

export function buildLivingCity(
  sceneModel: CitySceneModel,
  initialTheme: ThemeMode,
  textures: ProceduralTextureSet | null = null,
  assets: LoadedCityAssets | null = null
): BuiltCity {
  if ('isRealOsmMap' in sceneModel) {
    return buildRealOsmLivingCity(sceneModel as any, initialTheme, textures, assets);
  }
  const palette = CITY_THEMES[initialTheme];
  const root = new THREE.Group();
  const dataLayerGroup = new THREE.Group();
  root.add(dataLayerGroup);

  const { minX, maxX, minZ, maxZ, cityWidth, cityDepth } = sceneModel.bounds;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Reflective Urban Canal Water
  const waterMat = new THREE.MeshStandardMaterial({
    color: palette.waterColor,
    roughness: 0.12,
    metalness: 0.72,
    transparent: true,
    opacity: 0.94,
  });
  const waterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cityWidth + 18, 0.35, cityDepth + 18),
    waterMat
  );
  waterMesh.position.set(centerX, -0.42, centerZ);
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // 4 District Islands with Poly Haven CC0 concrete paving
  const islandMat = new THREE.MeshStandardMaterial({
    color: palette.islandBase,
    map: assets?.concreteDiff ?? textures?.sidewalkMap ?? null,
    roughness: 0.8,
    metalness: 0.08,
  });

  const qW = (cityWidth - CANAL_HALF_WIDTH * 2) / 2;
  const qD = (cityDepth - CANAL_HALF_WIDTH * 2) / 2;
  const qOffsetX = CANAL_HALF_WIDTH + qW / 2;
  const qOffsetZ = CANAL_HALF_WIDTH + qD / 2;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const island = new THREE.Mesh(new THREE.BoxGeometry(qW, 0.45, qD), islandMat);
      island.position.set(sx * qOffsetX, -0.225, sz * qOffsetZ);
      island.receiveShadow = true;
      root.add(island);
    }
  }

  // 4 Concrete & Steel Bridges over the Canal Cross
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    map: assets?.concreteDiff ?? null,
    roughness: 0.65,
    metalness: 0.25,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.35,
    metalness: 0.7,
  });

  for (const b of sceneModel.bridges) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(
        b.orientation === 'x' ? b.length : b.width,
        0.18,
        b.orientation === 'z' ? b.length : b.width
      ),
      bridgeMat
    );
    deck.position.set(b.x, 0.06, b.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    root.add(deck);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(
          b.orientation === 'x' ? b.length : 0.08,
          0.16,
          b.orientation === 'z' ? b.length : 0.08
        ),
        railMat
      );
      rail.position.set(
        b.x + (b.orientation === 'z' ? side * (b.width / 2 - 0.06) : 0),
        0.22,
        b.z + (b.orientation === 'x' ? side * (b.width / 2 - 0.06) : 0)
      );
      root.add(rail);
    }
  }

  // Data Layer: Paved Empty Plots & Markers
  const emptyPlots = sceneModel.emptyContributionDays;
  const padGeo = new THREE.BoxGeometry(0.9, 0.05, 0.9);
  const padMat = new THREE.MeshStandardMaterial({ color: palette.emptyPlotColor, roughness: 0.65 });
  const emptyPadInstances = new THREE.InstancedMesh(padGeo, padMat, Math.max(1, emptyPlots.length));
  emptyPadInstances.receiveShadow = true;

  const markerGeo = new THREE.OctahedronGeometry(0.12, 0);
  const markerMat = new THREE.MeshStandardMaterial({
    color: palette.emptyMarkerColor,
    emissive: palette.emptyMarkerColor,
    emissiveIntensity: 0.55,
  });
  const emptyMarkerInstances = new THREE.InstancedMesh(
    markerGeo,
    markerMat,
    Math.max(1, emptyPlots.length)
  );

  const dummy = new THREE.Object3D();
  const interactiveMeshes: THREE.Mesh[] = [];

  emptyPlots.forEach((plot, idx) => {
    dummy.position.set(plot.worldX, 0.02, plot.worldZ);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    emptyPadInstances.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(plot.worldX, 0.2, plot.worldZ);
    dummy.updateMatrix();
    emptyMarkerInstances.setMatrixAt(idx, dummy.matrix);

    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitPlane.rotation.x = -Math.PI / 2;
    hitPlane.position.set(plot.worldX, 0.06, plot.worldZ);
    hitPlane.userData = { day: plot.day };
    dataLayerGroup.add(hitPlane);
    interactiveMeshes.push(hitPlane);
  });

  if (emptyPlots.length > 0) {
    emptyPadInstances.instanceMatrix.needsUpdate = true;
    emptyMarkerInstances.instanceMatrix.needsUpdate = true;
    dataLayerGroup.add(emptyPadInstances, emptyMarkerInstances);
  }

  // Data Layer: Realistic Architectural Buildings (10 templates)
  const windowMatsAll: THREE.MeshStandardMaterial[] = [];
  for (const plot of sceneModel.plots) {
    if (plot.isEmpty) continue;
    const built = createRealisticBuilding(plot.day, plot.buildingHeight, assets);
    built.group.position.set(plot.worldX, 0, plot.worldZ);
    dataLayerGroup.add(built.group);
    interactiveMeshes.push(...built.hitMeshes);
    windowMatsAll.push(...built.windowMaterials);
  }

  const updateEmptyMarkers = (t: number, schedule: ReadonlyMap<string, TheftScheduleEntry>) => {
    if (emptyPlots.length === 0) return;
    for (let i = 0; i < emptyPlots.length; i++) {
      const plot = emptyPlots[i];
      const state = markerStateAt(plot.day.date, t, schedule);
      if (state === 'robbed') {
        dummy.position.set(plot.worldX, 0.05, plot.worldZ);
        dummy.scale.setScalar(0.18);
      } else if (state === 'stealing') {
        dummy.position.set(plot.worldX, 0.42, plot.worldZ);
        dummy.scale.setScalar(1.25);
      } else {
        dummy.position.set(plot.worldX, 0.2 + Math.sin(t * 2.5 + i) * 0.04, plot.worldZ);
        dummy.rotation.y = t * 1.4 + i;
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      emptyMarkerInstances.setMatrixAt(i, dummy.matrix);
    }
    emptyMarkerInstances.instanceMatrix.needsUpdate = true;
  };

  const applyTheme = (mode: ThemeMode) => {
    const p = CITY_THEMES[mode];
    waterMat.color.set(p.waterColor);
    islandMat.color.set(p.islandBase);
    padMat.color.set(p.emptyPlotColor);
    for (const wm of windowMatsAll) {
      wm.emissiveIntensity = mode === 'night' ? 0.55 : 0.15;
    }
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
    dataLayerGroup,
    interactiveMeshes,
    applyTheme,
    updateEmptyMarkers,
    dispose,
  };
}
