import * as THREE from 'three';
import { markerStateAt, type TheftScheduleEntry } from '../pursuit/timeline.ts';
import type { CitySceneModel, ContributionIntensity, ThemeMode } from '../types.ts';
import { createBuildingMesh } from './buildingStyles.ts';
import { CANAL_HALF_WIDTH } from './sceneModel.ts';
import { CITY_THEMES } from './themes.ts';

export interface BuiltCity {
  readonly root: THREE.Group;
  readonly interactiveMeshes: THREE.Mesh[];
  applyTheme: (mode: ThemeMode) => void;
  updateEmptyMarkers: (t: number, schedule: ReadonlyMap<string, TheftScheduleEntry>) => void;
  dispose: () => void;
}

export function buildLivingCity(
  sceneModel: CitySceneModel,
  initialTheme: ThemeMode
): BuiltCity {
  const palette = CITY_THEMES[initialTheme];
  const root = new THREE.Group();
  const { minX, maxX, minZ, maxZ, cityWidth, cityDepth } = sceneModel.bounds;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Reflective Canal Cross & Outer Water Basin
  const waterMat = new THREE.MeshStandardMaterial({
    color: palette.waterColor,
    roughness: 0.12,
    metalness: 0.65,
    transparent: true,
    opacity: 0.92,
  });
  const waterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cityWidth + 10, 0.35, cityDepth + 10),
    waterMat
  );
  waterMesh.position.set(centerX, -0.42, centerZ);
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // 4 District Islands separated by the central canal cross
  const islandMat = new THREE.MeshStandardMaterial({
    color: palette.islandBase,
    roughness: 0.78,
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

  // Wet-asphalt Pursuit Road Circuit
  const roadMat = new THREE.MeshStandardMaterial({
    color: palette.roadColor,
    roughness: 0.25,
    metalness: 0.38,
  });
  const pts = sceneModel.pursuitLoop.points;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.01) continue;
    const roadSeg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, len + 0.85), roadMat);
    roadSeg.position.set((a.x + b.x) / 2, 0.015, (a.z + b.z) / 2);
    roadSeg.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    roadSeg.receiveShadow = true;
    root.add(roadSeg);
  }

  // 4 Bridges spanning the Canal Cross (decks + side rails + bridge lights)
  const bridgeMat = new THREE.MeshStandardMaterial({ color: palette.islandRim, roughness: 0.5, metalness: 0.3 });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF',
    emissive: '#00E5FF',
    emissiveIntensity: 0.65,
  });

  for (const b of sceneModel.bridges) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(
        b.orientation === 'x' ? b.length : b.width,
        0.16,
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
          0.14,
          b.orientation === 'z' ? b.length : 0.08
        ),
        railMat
      );
      rail.position.set(
        b.x + (b.orientation === 'z' ? side * (b.width / 2 - 0.05) : 0),
        0.2,
        b.z + (b.orientation === 'x' ? side * (b.width / 2 - 0.05) : 0)
      );
      root.add(rail);
    }
  }

  // InstancedMesh for Empty Plot Pads & Empty-Day Cyan Markers
  const emptyPlots = sceneModel.emptyContributionDays;
  const padGeo = new THREE.BoxGeometry(0.9, 0.05, 0.9);
  const padMat = new THREE.MeshStandardMaterial({ color: palette.emptyPlotColor, roughness: 0.4 });
  const emptyPadInstances = new THREE.InstancedMesh(padGeo, padMat, Math.max(1, emptyPlots.length));
  emptyPadInstances.receiveShadow = true;

  const markerGeo = new THREE.OctahedronGeometry(0.18, 0);
  const markerMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF',
    emissive: '#00E5FF',
    emissiveIntensity: 0.85,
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

    dummy.position.set(plot.worldX, 0.28, plot.worldZ);
    dummy.updateMatrix();
    emptyMarkerInstances.setMatrixAt(idx, dummy.matrix);

    // Invisible lightweight hit plane for hover tooltip
    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitPlane.rotation.x = -Math.PI / 2;
    hitPlane.position.set(plot.worldX, 0.06, plot.worldZ);
    hitPlane.userData = { day: plot.day };
    root.add(hitPlane);
    interactiveMeshes.push(hitPlane);
  });

  if (emptyPlots.length > 0) {
    emptyPadInstances.instanceMatrix.needsUpdate = true;
    emptyMarkerInstances.instanceMatrix.needsUpdate = true;
    root.add(emptyPadInstances);
    root.add(emptyMarkerInstances);
  }

  // Active Contribution Buildings
  const buildingRefs: Array<{
    level: ContributionIntensity;
    windowMats: THREE.MeshStandardMaterial[];
    baseMats: THREE.MeshStandardMaterial[];
  }> = [];

  for (const plot of sceneModel.plots) {
    if (plot.isEmpty || !plot.style) continue;
    const built = createBuildingMesh(plot.day, plot.buildingHeight, plot.style, palette);
    built.group.position.set(plot.worldX, 0, plot.worldZ);
    root.add(built.group);
    interactiveMeshes.push(...built.hitMeshes);
    buildingRefs.push({
      level: plot.day.level,
      windowMats: built.windowMaterials,
      baseMats: built.baseMaterials,
    });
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
        dummy.position.set(plot.worldX, 0.55, plot.worldZ);
        dummy.scale.setScalar(1.35);
      } else {
        dummy.position.set(plot.worldX, 0.28 + Math.sin(t * 2.5 + i) * 0.05, plot.worldZ);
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
    roadMat.color.set(p.roadColor);
    padMat.color.set(p.emptyPlotColor);
    bridgeMat.color.set(p.islandRim);

    for (const ref of buildingRefs) {
      const c = p.levelColors[ref.level];
      const g = p.windowGlow[ref.level];
      ref.baseMats.forEach((m) => m.color.set(c));
      ref.windowMats.forEach((m) => {
        m.color.set(g.color);
        m.emissive.set(g.color);
        m.emissiveIntensity = g.intensity;
      });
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
    interactiveMeshes,
    applyTheme,
    updateEmptyMarkers,
    dispose,
  };
}
