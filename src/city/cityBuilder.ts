import * as THREE from 'three';
import type { CityPlotModel, CitySceneModel, ContributionIntensity, ThemeMode } from '../types.ts';
import { createBuildingMesh } from './buildingStyles.ts';
import {
  CELL_SPACING,
  ROAD_INTERVAL,
  weekToWorldX,
  weekdayToWorldZ,
} from './sceneModel.ts';
import { CITY_THEMES } from './themes.ts';

export interface EmptyMarkerEntry {
  readonly plot: CityPlotModel;
  readonly mesh: THREE.Mesh;
  readonly ring: THREE.Mesh;
  readonly baseY: number;
}

export interface BuiltCity {
  root: THREE.Group;
  emptyMarkersByDate: ReadonlyMap<string, EmptyMarkerEntry>;
  interactiveMeshes: THREE.Mesh[];
  applyTheme: (mode: ThemeMode) => void;
  updateBuildAnimation: (elapsedSec: number) => boolean;
  updateEnvironment: (elapsedSec: number, consumedDates: ReadonlySet<string>) => void;
}

export function buildLivingCity(
  sceneModel: CitySceneModel,
  initialTheme: ThemeMode
): BuiltCity {
  const palette = CITY_THEMES[initialTheme];
  const root = new THREE.Group();
  const { totalWeeks } = sceneModel;
  const { cityWidth, cityDepth } = sceneModel.bounds;

  // Water basin
  const waterMat = new THREE.MeshStandardMaterial({
    color: palette.waterColor,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cityWidth + 10, 0.35, cityDepth + 10),
    waterMat
  );
  waterMesh.position.y = -0.52;
  waterMesh.receiveShadow = true;
  root.add(waterMesh);

  // Island foundation
  const islandMat = new THREE.MeshStandardMaterial({
    color: palette.islandBase,
    roughness: 0.82,
    metalness: 0.05,
  });
  const islandMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cityWidth, 0.55, cityDepth),
    islandMat
  );
  islandMesh.position.y = -0.275;
  islandMesh.receiveShadow = true;
  root.add(islandMesh);

  const rimMat = new THREE.MeshStandardMaterial({
    color: palette.islandRim,
    roughness: 0.65,
  });
  const rimMesh = new THREE.Mesh(
    new THREE.BoxGeometry(cityWidth + 0.35, 0.18, cityDepth + 0.35),
    rimMat
  );
  rimMesh.position.y = -0.46;
  root.add(rimMesh);

  // Perimeter avenue roads
  const roadMat = new THREE.MeshStandardMaterial({ color: palette.roadColor, roughness: 0.9 });
  const markingMat = new THREE.MeshStandardMaterial({ color: palette.roadMarking, roughness: 0.7 });

  const topRoadZ = weekdayToWorldZ(0) - CELL_SPACING * 0.95;
  const botRoadZ = weekdayToWorldZ(6) + CELL_SPACING * 0.95;

  for (const rz of [topRoadZ, botRoadZ]) {
    const road = new THREE.Mesh(new THREE.BoxGeometry(cityWidth - 1.4, 0.03, 0.7), roadMat);
    road.position.set(0, 0.015, rz);
    road.receiveShadow = true;
    root.add(road);

    for (let x = -cityWidth / 2 + 1.5; x < cityWidth / 2 - 1.5; x += 1.8) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.035, 0.08), markingMat);
      dash.position.set(x, 0.018, rz);
      root.add(dash);
    }
  }

  // Cross-boulevards, street lights & trees
  const poleMat = new THREE.MeshStandardMaterial({ color: palette.streetLightPole, metalness: 0.5 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: palette.streetLightBulb,
    emissive: palette.streetLightBulb,
    emissiveIntensity: palette.streetLightIntensity,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: palette.treeTrunk, roughness: 0.9 });
  const foliageMats = palette.treeFoliage.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
  );

  for (let w = ROAD_INTERVAL; w < totalWeeks; w += ROAD_INTERVAL) {
    const prevX = weekToWorldX(w - 1, totalWeeks);
    const nextX = weekToWorldX(w, totalWeeks);
    const roadX = (prevX + nextX) / 2;

    const crossRoad = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.03, cityDepth - 1.6),
      roadMat
    );
    crossRoad.position.set(roadX, 0.015, 0);
    crossRoad.receiveShadow = true;
    root.add(crossRoad);

    for (const lz of [-3.6, 0, 3.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.85, 6), poleMat);
      pole.position.set(roadX - 0.34, 0.425, lz);
      pole.castShadow = true;
      root.add(pole);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bulbMat);
      bulb.position.set(roadX - 0.34, 0.88, lz);
      root.add(bulb);
    }
  }

  for (let w = 0; w < totalWeeks; w += 3) {
    const tx = weekToWorldX(w, totalWeeks);
    for (const tz of [topRoadZ - 0.72, botRoadZ + 0.72]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.28, 6), trunkMat);
      trunk.position.set(tx, 0.14, tz);
      trunk.castShadow = true;
      root.add(trunk);

      const crownMat = foliageMats[(w + (tz > 0 ? 1 : 0)) % foliageMats.length];
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 6), crownMat);
      crown.position.set(tx, 0.48, tz);
      crown.castShadow = true;
      root.add(crown);
    }
  }

  const emptyPlotMat = new THREE.MeshStandardMaterial({
    color: palette.emptyPlotColor,
    roughness: 0.25,
    metalness: 0.2,
  });
  const emptyMarkerMat = new THREE.MeshStandardMaterial({
    color: palette.emptyMarkerColor,
    emissive: palette.emptyMarkerColor,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const emptyMarkersByDate = new Map<string, EmptyMarkerEntry>();
  const interactiveMeshes: THREE.Mesh[] = [];
  const buildingGroups: Array<{ group: THREE.Group; weekIndex: number; targetScaleY: number }> = [];
  const buildingRefs: Array<{
    level: ContributionIntensity;
    windowMats: THREE.MeshStandardMaterial[];
    baseMats: THREE.MeshStandardMaterial[];
  }> = [];

  for (const plot of sceneModel.plots) {
    if (!plot.isEmpty && plot.style) {
      const built = createBuildingMesh(plot.day, plot.buildingHeight, plot.style, palette);
      built.group.position.set(plot.worldX, 0, plot.worldZ);
      built.group.scale.y = 0.001;
      root.add(built.group);

      interactiveMeshes.push(...built.hitMeshes);
      buildingGroups.push({
        group: built.group,
        weekIndex: plot.day.weekIndex,
        targetScaleY: 1,
      });
      buildingRefs.push({
        level: plot.day.level,
        windowMats: built.windowMaterials,
        baseMats: built.baseMaterials,
      });
    } else {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.92), emptyPlotMat);
      pad.position.set(plot.worldX, 0.01, plot.worldZ);
      pad.receiveShadow = true;
      pad.userData = { day: plot.day };
      root.add(pad);
      interactiveMeshes.push(pad);

      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), emptyMarkerMat);
      const baseY = 0.28;
      marker.position.set(plot.worldX, baseY, plot.worldZ);
      marker.castShadow = true;
      marker.userData = { day: plot.day };
      root.add(marker);
      interactiveMeshes.push(marker);

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 16), emptyMarkerMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(plot.worldX, 0.045, plot.worldZ);
      root.add(ring);

      emptyMarkersByDate.set(plot.day.date, { plot, mesh: marker, ring, baseY });
    }
  }

  const applyTheme = (mode: ThemeMode) => {
    const p = CITY_THEMES[mode];
    waterMat.color.set(p.waterColor);
    islandMat.color.set(p.islandBase);
    rimMat.color.set(p.islandRim);
    roadMat.color.set(p.roadColor);
    markingMat.color.set(p.roadMarking);
    emptyPlotMat.color.set(p.emptyPlotColor);
    emptyMarkerMat.color.set(p.emptyMarkerColor);
    emptyMarkerMat.emissive.set(p.emptyMarkerColor);
    poleMat.color.set(p.streetLightPole);
    bulbMat.color.set(p.streetLightBulb);
    bulbMat.emissive.set(p.streetLightBulb);
    bulbMat.emissiveIntensity = p.streetLightIntensity;
    trunkMat.color.set(p.treeTrunk);
    foliageMats.forEach((m, i) => m.color.set(p.treeFoliage[i % p.treeFoliage.length]));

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

  const updateBuildAnimation = (elapsedSec: number): boolean => {
    let allDone = true;
    for (const b of buildingGroups) {
      const delay = b.weekIndex * 0.032;
      const localT = (elapsedSec - delay) / 0.55;
      if (localT <= 0) {
        b.group.scale.y = 0.001;
        allDone = false;
      } else if (localT < 1) {
        const c1 = 1.4;
        const c3 = c1 + 1;
        const eased = 1 + c3 * Math.pow(localT - 1, 3) + c1 * Math.pow(localT - 1, 2);
        b.group.scale.y = Math.max(0.001, eased);
        allDone = false;
      } else {
        b.group.scale.y = b.targetScaleY;
      }
    }
    return allDone;
  };

  const updateEnvironment = (elapsedSec: number, consumedDates: ReadonlySet<string>) => {
    let i = 0;
    for (const [date, em] of emptyMarkersByDate) {
      if (consumedDates.has(date)) {
        em.mesh.visible = false;
        em.ring.visible = false;
      } else {
        em.mesh.visible = true;
        em.ring.visible = true;
        em.mesh.position.y = em.baseY + Math.sin(elapsedSec * 2.6 + i * 0.5) * 0.06;
        em.mesh.rotation.y = elapsedSec * 1.4 + i;
        const pulse = 0.85 + Math.sin(elapsedSec * 3.2 + i) * 0.18;
        em.ring.scale.set(pulse, pulse, 1);
      }
      i++;
    }
  };

  return {
    root,
    emptyMarkersByDate,
    interactiveMeshes,
    applyTheme,
    updateBuildAnimation,
    updateEnvironment,
  };
}
