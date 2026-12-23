import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import type { RealMapCityScene } from '../map/realMapScene.ts';
import type { PursuitLevel } from '../pursuit/timeline.ts';
import type { EntityPosition, StreetscapeSystem } from './streetscape.ts';

interface SignalHead {
  red: THREE.Mesh;
  amber: THREE.Mesh;
  green: THREE.Mesh;
  phaseOffset: number;
}

interface RiggedPed {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walkAction?: THREE.AnimationAction;
  runAction?: THREE.AnimationAction;
  baseX: number;
  baseZ: number;
  fleeDirX: number;
  fleeDirZ: number;
  phase: number;
}

function normalizeAndScaleGltf(obj: THREE.Object3D, targetHeight: number): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const h = Math.max(size.y, 0.25);
  const scale = Math.min(40.0, Math.max(0.05, targetHeight / h));
  obj.scale.setScalar(scale);
  obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  const wrapper = new THREE.Group();
  wrapper.add(obj);
  return wrapper;
}

export function buildRealOsmStreetscape(
  sceneModel: RealMapCityScene,
  assets: LoadedCityAssets | null
): StreetscapeSystem {
  const group = new THREE.Group();
  const pts = sceneModel.pursuitLoop.points;
  const { osmMap } = sceneModel;

  // 1. Street Lamps + Warm Ground Light Pools along the Pursuit Circuit
  const lampPositions: { x: number; z: number; yaw: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 15) continue;
    const yaw = Math.atan2(dx, dz);
    const nx = (-dz / len) * 6.5;
    const nz = (dx / len) * 6.5;
    const count = Math.max(1, Math.floor(len / 55));
    for (let k = 0; k < count && lampPositions.length < 70; k++) {
      const u = (k + 0.5) / count;
      lampPositions.push({
        x: a.x + dx * u + nx,
        z: a.z + dz * u + nz,
        yaw,
      });
    }
  }

  if (lampPositions.length > 0) {
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.18, 7.2, 6),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.35 }),
      lampPositions.length
    );
    const bulbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.9, 0.25, 0.45),
      new THREE.MeshBasicMaterial({ color: '#FDE68A' }),
      lampPositions.length
    );
    const poolInst = new THREE.InstancedMesh(
      new THREE.CircleGeometry(7.5, 16),
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
      lampPositions.length
    );

    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampPositions.length; i++) {
      const lp = lampPositions[i];
      dummy.position.set(lp.x, 3.6, lp.z);
      dummy.rotation.set(0, lp.yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x, 7.25, lp.z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x, 0.08, lp.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poolInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, bulbInst, poolInst);
  }

  // 2. Real OSM Traffic Signals (cycling red/amber/green; amber flash at L3+)
  const signalNodes =
    osmMap.signals.length > 0
      ? osmMap.signals.slice(0, 12)
      : pts.filter((_, i) => i % 6 === 0).map((p, idx) => ({ id: idx, x: p.x + 5, z: p.z + 5 }));

  const signalHeads: SignalHead[] = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.4 });

  signalNodes.forEach((sn, idx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.6, 6), poleMat);
    post.position.set(sn.x, 2.8, sn.z);
    group.add(post);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.6), poleMat);
    housing.position.set(sn.x, 5.2, sn.z);
    group.add(housing);

    const red = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#1F2937' }));
    red.position.set(sn.x, 5.75, sn.z + 0.3);
    const amber = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#1F2937' }));
    amber.position.set(sn.x, 5.2, sn.z + 0.3);
    const green = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#22C55E' }));
    green.position.set(sn.x, 4.65, sn.z + 0.3);
    group.add(red, amber, green);

    signalHeads.push({ red, amber, green, phaseOffset: idx * 1.4 });
  });

  // 3. Ambient Cars driving on the real OSM pursuit loop (pull over on sirens)
  const ambientCars = Array.from({ length: 10 }, (_, i) => ({
    offset: i / 10,
    speed: 0.015 + (i % 3) * 0.004,
  }));
  const ambientCarInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.0, 1.35, 4.4),
    new THREE.MeshPhysicalMaterial({ color: '#64748B', clearcoat: 1.0, roughness: 0.25, metalness: 0.5 }),
    ambientCars.length
  );
  ambientCarInst.castShadow = true;
  group.add(ambientCarInst);

  // 4. Rigged Pedestrians (Soldier.glb) & Dogs (pet.glb) in parks/sidewalks (flee sirens)
  const safeAnchors: { x: number; z: number }[] = [];
  for (const pk of osmMap.parks) {
    if (pk.points.length > 0) {
      safeAnchors.push({ x: pk.points[0].x, z: pk.points[0].z });
    }
  }
  while (safeAnchors.length < 8) {
    const idx = safeAnchors.length;
    const angle = (idx / 8) * Math.PI * 2;
    safeAnchors.push({ x: Math.cos(angle) * 260, z: Math.sin(angle) * 260 });
  }

  const riggedPeds: RiggedPed[] = [];
  const riggedPets: RiggedPed[] = [];

  if (assets?.soldierGltf) {
    for (let i = 0; i < 6; i++) {
      const clone = SkeletonUtils.clone(assets.soldierGltf.scene);
      clone.scale.setScalar(1.3);
      const mixer = new THREE.AnimationMixer(clone);
      const walkClip = assets.soldierGltf.animations.find((a) => a.name.toLowerCase().includes('walk'));
      const runClip = assets.soldierGltf.animations.find((a) => a.name.toLowerCase().includes('run'));
      const walkAction = walkClip ? mixer.clipAction(walkClip) : undefined;
      const runAction = runClip ? mixer.clipAction(runClip) : undefined;
      walkAction?.play();
      group.add(clone);
      const anchor = safeAnchors[i % safeAnchors.length];
      const angle = i * 1.1;
      riggedPeds.push({
        root: clone,
        mixer,
        walkAction,
        runAction,
        baseX: anchor.x + Math.cos(angle) * 8,
        baseZ: anchor.z + Math.sin(angle) * 8,
        fleeDirX: Math.cos(angle),
        fleeDirZ: Math.sin(angle),
        phase: i * 0.8,
      });
    }
  }

  if (assets?.petGltf) {
    for (let i = 0; i < 3; i++) {
      const clone = SkeletonUtils.clone(assets.petGltf.scene);
      const wrapped = normalizeAndScaleGltf(clone, 1.1);
      const mixer = new THREE.AnimationMixer(clone);
      group.add(wrapped);
      const anchor = safeAnchors[(i + 2) % safeAnchors.length];
      const angle = i * 1.7;
      riggedPets.push({
        root: wrapped,
        mixer,
        baseX: anchor.x + Math.cos(angle) * 10,
        baseZ: anchor.z + Math.sin(angle) * 10,
        fleeDirX: Math.cos(angle),
        fleeDirZ: Math.sin(angle),
        phase: i * 1.3,
      });
    }
  }

  // 5. Poly Haven CC0 Streetscape, Gardens, River Ships & Landmark Props
  // Filter out the Sabarmati River & bridge zone (|x| < 115) for land props
  const isOnLand = (x: number) => Math.abs(x) >= 115;

  const parkCenters = osmMap.parks
    .map((pk) => {
      if (pk.points.length === 0) return null;
      let sx = 0;
      let sz = 0;
      for (const p of pk.points) {
        sx += p.x;
        sz += p.z;
      }
      return { x: sx / pk.points.length, z: sz / pk.points.length };
    })
    .filter((p): p is { x: number; z: number } => p !== null && isOnLand(p.x));

  const gardenAnchors = parkCenters.length > 0 ? parkCenters : safeAnchors.filter((a) => isOnLand(a.x));

  const loopSideSpots = (stride: number, offsetSide: number, maxCount: number) => {
    const out: { x: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < pts.length - 1 && out.length < maxCount; i += stride) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      if (!isOnLand(mx)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 4) continue;
      const nx = (-dz / len) * offsetSide;
      const nz = (dx / len) * offsetSide;
      if (!isOnLand(mx + nx)) continue;
      out.push({ x: mx + nx, z: mz + nz, yaw: Math.atan2(dx, dz) });
    }
    return out;
  };

  // Every square & signal node for fire hydrants & metal trash cans (dustbins)
  const squareAndSignalSpots = [
    ...signalNodes.filter((sn) => isOnLand(sn.x)).map((sn, i) => ({ x: sn.x, z: sn.z, yaw: i * 0.6 })),
    ...osmMap.crossings.filter((cr) => isOnLand(cr.x)).slice(0, 12).map((cr, i) => ({ x: cr.x, z: cr.z, yaw: i * 0.8 })),
    ...loopSideSpots(14, 6.2, 12),
  ];

  if (assets?.buildingGltf) {
    const landmarkSpots = [
      { x: -195, z: -125, yaw: 0.3 },
      { x: 205, z: 135, yaw: -0.4 },
      { x: -210, z: 240, yaw: 1.1 },
    ];
    for (const sp of landmarkSpots) {
      const clone = assets.buildingGltf.scene.clone(true);
      clone.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          child.material = child.material.clone();
          child.material.emissiveIntensity = 0.08;
          child.material.roughness = 0.72;
          child.material.color.multiplyScalar(0.55);
        }
      });
      const wrapped = normalizeAndScaleGltf(clone, 32);
      wrapped.position.set(sp.x, 0.02, sp.z);
      wrapped.rotation.y = sp.yaw;
      group.add(wrapped);
    }
  }

  const isLowQuality = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('quality') === 'low';
  if (assets?.ferrariGltf && !isLowQuality) {
    for (const sp of loopSideSpots(45, 5.2, 3)) {
      const clone = assets.ferrariGltf.scene.clone(true);
      const wrapped = normalizeAndScaleGltf(clone, 2.4);
      wrapped.position.set(sp.x, 0.04, sp.z);
      wrapped.rotation.y = sp.yaw;
      group.add(wrapped);
    }
  }

  const propPlacements: { id: string; targetHeight: number; yPos?: number; spots: { x: number; z: number; yaw: number }[] }[] = [
    {
      id: 'dutch_ship_large_02',
      targetHeight: 16.0,
      yPos: -0.35,
      spots: [
        { x: -18, z: -380, yaw: 0.15 },
        { x: 14, z: -160, yaw: -0.2 },
        { x: -10, z: 50, yaw: 0.08 },
        { x: 18, z: 260, yaw: -0.12 },
        { x: -22, z: 460, yaw: 0.22 },
      ],
    },
    {
      id: 'tree_small_02',
      targetHeight: 10.5,
      spots: [
        ...osmMap.trees.filter((t) => isOnLand(t.x)).slice(0, 12).map((t, i) => ({ x: t.x, z: t.z, yaw: i * 0.7 })),
        ...gardenAnchors.map((a, i) => ({ x: a.x + 8, z: a.z + 6, yaw: i * 0.9 })),
        ...loopSideSpots(12, 9.5, 18),
      ],
    },
    {
      id: 'leipoldtia_schultzei',
      targetHeight: 2.2,
      spots: [
        ...gardenAnchors.map((a, i) => ({ x: a.x - 5, z: a.z + 4, yaw: i * 1.2 })),
        ...loopSideSpots(20, -8.5, 8),
      ],
    },
    {
      id: 'namaqualand_boulder_02',
      targetHeight: 2.8,
      spots: [
        ...gardenAnchors.map((a, i) => ({ x: a.x + 4, z: a.z - 6, yaw: i * 1.5 })),
        ...loopSideSpots(28, 10.5, 6),
      ],
    },
    {
      id: 'wooden_picnic_table',
      targetHeight: 2.0,
      spots: gardenAnchors.map((a, i) => ({ x: a.x + 12, z: a.z - 3, yaw: i * 0.7 })),
    },
    {
      id: 'outdoor_table_chair_set_01',
      targetHeight: 2.0,
      spots: gardenAnchors.map((a, i) => ({ x: a.x - 11, z: a.z - 5, yaw: i * 1.1 })),
    },
    {
      id: 'round_wooden_table_01',
      targetHeight: 1.8,
      spots: gardenAnchors.map((a, i) => ({ x: a.x + 7, z: a.z + 11, yaw: i * 0.5 })),
    },
    {
      id: 'CoffeeCart_01',
      targetHeight: 3.4,
      spots: gardenAnchors.slice(0, 6).map((a, i) => ({ x: a.x - 8, z: a.z + 9, yaw: i * 1.4 })),
    },
    {
      id: 'fire_hydrant',
      targetHeight: 1.9,
      spots: squareAndSignalSpots.map((s) => ({ x: s.x + 1.5, z: s.z, yaw: s.yaw })),
    },
    {
      id: 'metal_trash_can',
      targetHeight: 1.9,
      spots: squareAndSignalSpots.map((s) => ({ x: s.x - 1.5, z: s.z, yaw: s.yaw })),
    },
    {
      id: 'security_camera_01',
      targetHeight: 1.4,
      yPos: 5.3,
      spots: signalNodes.slice(0, 8).map((sn) => ({ x: sn.x, z: sn.z, yaw: 0 })),
    },
    {
      id: 'WetFloorSign_01',
      targetHeight: 1.7,
      spots: gardenAnchors.slice(0, 5).map((a, i) => ({ x: a.x + 2, z: a.z + 2, yaw: i * 0.8 })),
    },
    {
      id: 'covered_car',
      targetHeight: 2.8,
      spots: loopSideSpots(16, 5.4, 14),
    },
  ];

  for (const cfg of propPlacements) {
    const gltf = assets?.props?.[cfg.id];
    if (!gltf) continue;
    for (const spot of cfg.spots) {
      const clone = gltf.scene.clone(true);
      const wrapped = normalizeAndScaleGltf(clone, cfg.targetHeight);
      wrapped.position.set(spot.x, cfg.yPos ?? 0.02, spot.z);
      wrapped.rotation.y = spot.yaw;
      group.add(wrapped);
    }
  }

  const getPedestrianAndPetPositions = (tSec: number, level: PursuitLevel): EntityPosition[] => {
    const fleeDist = level >= 1 ? 18 : 0;
    const out: EntityPosition[] = [];
    for (const p of riggedPeds) {
      out.push({
        x: p.baseX + p.fleeDirX * fleeDist + Math.sin(tSec + p.phase) * 2.5,
        z: p.baseZ + p.fleeDirZ * fleeDist + Math.cos(tSec + p.phase) * 2.5,
      });
    }
    for (const pt of riggedPets) {
      out.push({
        x: pt.baseX + pt.fleeDirX * fleeDist + Math.sin(tSec * 1.4 + pt.phase) * 3.0,
        z: pt.baseZ + pt.fleeDirZ * fleeDist + Math.cos(tSec * 1.4 + pt.phase) * 3.0,
      });
    }
    return out;
  };

  const dummy = new THREE.Object3D();
  const update = (tSec: number, dt: number, level: PursuitLevel) => {
    signalHeads.forEach((sh) => {
      if (level >= 3) {
        const blink = Math.floor(tSec * 2) % 2 === 0;
        (sh.red.material as THREE.MeshBasicMaterial).color.set('#1F2937');
        (sh.amber.material as THREE.MeshBasicMaterial).color.set(blink ? '#F59E0B' : '#1F2937');
        (sh.green.material as THREE.MeshBasicMaterial).color.set('#1F2937');
      } else {
        const cycle = (tSec + sh.phaseOffset) % 6;
        const isGreen = cycle < 2.5;
        const isAmber = cycle >= 2.5 && cycle < 3.5;
        (sh.green.material as THREE.MeshBasicMaterial).color.set(isGreen ? '#22C55E' : '#1F2937');
        (sh.amber.material as THREE.MeshBasicMaterial).color.set(isAmber ? '#F59E0B' : '#1F2937');
        (sh.red.material as THREE.MeshBasicMaterial).color.set(!isGreen && !isAmber ? '#EF3340' : '#1F2937');
      }
    });

    if (pts.length >= 2) {
      const pullOver = level >= 1 ? 3.8 : 1.6;
      ambientCars.forEach((car, idx) => {
        const progress = ((car.offset + tSec * car.speed * (level >= 1 ? 0.25 : 1)) % 1 + 1) % 1;
        const segFloat = progress * (pts.length - 1);
        const segIdx = Math.floor(segFloat);
        const frac = segFloat - segIdx;
        const a = pts[segIdx];
        const b = pts[(segIdx + 1) % pts.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const nx = -dz / len;
        const nz = dx / len;
        dummy.position.set(a.x + dx * frac + nx * pullOver, 0.78, a.z + dz * frac + nz * pullOver);
        dummy.rotation.set(0, Math.atan2(dx, dz), 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        ambientCarInst.setMatrixAt(idx, dummy.matrix);
      });
      ambientCarInst.instanceMatrix.needsUpdate = true;
    }

    const fleeing = level >= 1;
    const fleeDist = fleeing ? 18 : 0;
    for (const p of riggedPeds) {
      p.mixer.update(dt);
      if (fleeing && p.runAction && p.walkAction) {
        p.walkAction.stop();
        p.runAction.play();
      } else if (!fleeing && p.walkAction && p.runAction) {
        p.runAction.stop();
        p.walkAction.play();
      }
      p.root.position.set(
        p.baseX + p.fleeDirX * fleeDist + Math.sin(tSec + p.phase) * 2.5,
        0.02,
        p.baseZ + p.fleeDirZ * fleeDist + Math.cos(tSec + p.phase) * 2.5
      );
      p.root.rotation.y = Math.atan2(p.fleeDirX, p.fleeDirZ);
    }

    for (const pt of riggedPets) {
      pt.root.position.set(
        pt.baseX + pt.fleeDirX * fleeDist + Math.sin(tSec * 1.4 + pt.phase) * 3.0,
        0.02,
        pt.baseZ + pt.fleeDirZ * fleeDist + Math.cos(tSec * 1.4 + pt.phase) * 3.0
      );
      pt.root.rotation.y = Math.atan2(pt.fleeDirX, pt.fleeDirZ);
    }
  };

  return {
    group,
    update,
    applySceneryDamage: () => {},
    restoreScenery: () => {},
    getPedestrianAndPetPositions,
    getDrawStats: () => ({ instancedCount: 4 }),
    dispose: () => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
