import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { LoadedCityAssets } from '../assets/assetRegistry.ts';
import type { PursuitLevel } from '../pursuit/timeline.ts';
import type { CitySceneModel } from '../types.ts';
import { buildRealOsmStreetscape } from './realStreetscape.ts';
import type { ProceduralTextureSet } from './textures.ts';

export interface EntityPosition {
  readonly x: number;
  readonly z: number;
}

export interface StreetscapeSystem {
  readonly group: THREE.Group;
  update: (tSec: number, dt: number, level: PursuitLevel, heliPos: EntityPosition | null) => void;
  applySceneryDamage: (impactX: number, impactZ: number) => void;
  restoreScenery: () => void;
  getPedestrianAndPetPositions: (tSec: number, level: PursuitLevel) => EntityPosition[];
  getDrawStats: () => { instancedCount: number };
  dispose: () => void;
}

interface RiggedAgent {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walkAction?: THREE.AnimationAction;
  runAction?: THREE.AnimationAction;
  baseX: number;
  baseZ: number;
  phase: number;
}

export function buildStreetscape(
  sceneModel: CitySceneModel,
  textures: ProceduralTextureSet | null,
  assets: LoadedCityAssets | null = null
): StreetscapeSystem {
  if ('isRealOsmMap' in sceneModel) {
    return buildRealOsmStreetscape(sceneModel as any, assets);
  }
  const group = new THREE.Group();
  const { minX, maxX, minZ, maxZ } = sceneModel.bounds;
  const pts = sceneModel.pursuitLoop.points;

  // 1. Realistic Wet-Asphalt Road Circuit (Poly Haven CC0 asphalt_02 + lane markings)
  const roadMat = new THREE.MeshStandardMaterial({
    color: '#2B303B',
    map: assets?.asphaltDiff ?? textures?.roadMap ?? null,
    roughnessMap: assets?.asphaltRough ?? textures?.roadRoughnessMap ?? null,
    roughness: 0.34,
    metalness: 0.28,
  });

  const kerbMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.85 });
  const markingMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55 });

  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.05) continue;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);

    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.04, len + 1.55), roadMat);
    seg.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
    seg.rotation.y = yaw;
    seg.receiveShadow = true;
    group.add(seg);

    // Center dashed line
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.044, len * 0.7), markingMat);
    dash.position.set((a.x + b.x) / 2, 0.023, (a.z + b.z) / 2);
    dash.rotation.y = yaw;
    group.add(dash);
  }

  // Manholes & drainage grates along road segments
  const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.45 });
  const manholeInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12),
    ironMat,
    pts.length
  );
  const dummy = new THREE.Object3D();
  pts.forEach((p, idx) => {
    dummy.position.set(p.x, 0.026, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    manholeInst.setMatrixAt(idx, dummy.matrix);
  });
  group.add(manholeInst);

  // Crosswalks at 4 bridge entrances
  for (const br of sceneModel.bridges) {
    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.046, 0.8), markingMat);
      if (br.orientation === 'x') {
        stripe.position.set(br.x + (br.length / 2 + 0.5), 0.025, br.z + s * 0.28);
      } else {
        stripe.rotation.y = Math.PI / 2;
        stripe.position.set(br.x + s * 0.28, 0.025, br.z + (br.length / 2 + 0.5));
      }
      group.add(stripe);
    }
  }

  // 2. Traffic Signals at 4 bridge junctions
  const signalHeads: Array<{ red: THREE.Mesh; amber: THREE.Mesh; green: THREE.Mesh; phaseOffset: number }> = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.35 });
  for (let i = 0; i < sceneModel.bridges.length; i++) {
    const br = sceneModel.bridges[i];
    const sx = br.x + (br.orientation === 'x' ? br.length / 2 + 0.65 : 1.05);
    const sz = br.z + (br.orientation === 'z' ? br.length / 2 + 0.65 : 1.05);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.55, 8), poleMat);
    post.position.set(sx, 0.78, sz);
    group.add(post);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.24), poleMat);
    housing.position.set(sx, 1.7, sz);
    group.add(housing);

    const mkLamp = (dy: number, col: string) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: col })
      );
      m.position.set(sx, 1.7 + dy, sz + 0.12);
      group.add(m);
      return m;
    };
    signalHeads.push({
      red: mkLamp(0.17, '#EF3340'),
      amber: mkLamp(0, '#F59E0B'),
      green: mkLamp(-0.17, '#22C55E'),
      phaseOffset: i * 1.5,
    });
  }

  // 3. Instanced Street Lamps & Warm Ground Light Pools
  const lampCoords = pts.map((a) => ({
    x: a.x + (a.x > 0 ? 1.05 : -1.05),
    z: a.z + (a.z > 0 ? 1.05 : -1.05),
  }));
  const lampPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.055, 1.75, 8), poleMat, lampCoords.length);
  const lampBulbInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#FDE68A' }),
    lampCoords.length
  );
  const lampPoolInst = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1.35, 14),
    new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    lampCoords.length
  );

  lampCoords.forEach((lc, idx) => {
    dummy.position.set(lc.x, 0.88, lc.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lc.x, 1.78, lc.z);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lc.x, 0.05, lc.z);
    dummy.rotation.x = -Math.PI / 2;
    dummy.updateMatrix();
    lampPoolInst.setMatrixAt(idx, dummy.matrix);
  });
  group.add(lampPoleInst, lampBulbInst, lampPoolInst);

  // 4. Urban Furniture: Bus Shelters (breakable glass), Benches, Bins, Barriers, Signs
  const shelterGlassMeshes: THREE.Mesh[] = [];
  const signMeshes: THREE.Mesh[] = [];
  const shelterMat = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.5,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.75 });
  const signMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#D97706', emissiveIntensity: 0.45 });

  const shelterCoords = [
    { x: minX + 2.2, z: -3.0 },
    { x: maxX - 2.2, z: 3.0 },
    { x: -3.0, z: minZ + 2.2 },
    { x: 3.0, z: maxZ - 2.2 },
  ];

  for (const sc of shelterCoords) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.72), poleMat);
    roof.position.set(sc.x, 0.88, sc.z);
    group.add(roof);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.74, 0.06), shelterMat.clone());
    glass.position.set(sc.x, 0.44, sc.z - 0.3);
    group.add(glass);
    shelterGlassMeshes.push(glass);

    // Bench & bin
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.28), woodMat);
    bench.position.set(sc.x, 0.22, sc.z - 0.08);
    group.add(bench);

    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.32, 8), ironMat);
    bin.position.set(sc.x + 0.85, 0.16, sc.z);
    group.add(bin);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.06), signMat);
    sign.position.set(sc.x + 1.15, 0.7, sc.z);
    group.add(sign);
    signMeshes.push(sign);

    // Concrete planter kerb
    const planter = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.7), kerbMat);
    planter.position.set(sc.x - 1.2, 0.11, sc.z);
    group.add(planter);
  }

  // 5. Natural Vegetation: Broadleaf Trees (multi-lobe crown) + Conifer Pines + Bushes
  const trees: Array<{ x: number; z: number; scale: number; isPine: boolean }> = [];
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const tx = Math.cos(angle) * ((maxX - minX) * 0.46);
    const tz = Math.sin(angle) * ((maxZ - minZ) * 0.46);
    trees.push({ x: tx, z: tz, scale: 0.85 + (i % 3) * 0.22, isPine: i % 2 === 1 });
  }

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.06, 0.1, 0.5, 7),
    new THREE.MeshStandardMaterial({ color: '#4E3629', roughness: 0.92 }),
    trees.length
  );
  const broadleafTrees = trees.filter((t) => !t.isPine);
  const pineTrees = trees.filter((t) => t.isPine);

  const broadleafInst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.46, 2),
    new THREE.MeshStandardMaterial({ color: '#235327', roughness: 0.85 }),
    Math.max(1, broadleafTrees.length)
  );
  const pineInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.38, 0.95, 10),
    new THREE.MeshStandardMaterial({ color: '#1B4332', roughness: 0.85 }),
    Math.max(1, pineTrees.length)
  );
  group.add(trunkInst, broadleafInst, pineInst);

  // 6. Instanced Ambient Cars (pull over on sirens)
  const ambientCars = Array.from({ length: 8 }, (_, i) => ({
    segIndex: (i * 2) % pts.length,
    offset: (i % 3) * 0.3,
    speed: 0.06 + (i % 2) * 0.02,
  }));
  const ambientCarInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.76, 0.34, 1.5),
    new THREE.MeshPhysicalMaterial({ color: '#64748B', clearcoat: 1.0, roughness: 0.22 }),
    ambientCars.length
  );
  group.add(ambientCarInst);

  // 7. Rigged Pedestrians (Soldier.glb) & Rigged Animals (Fox.glb) with fallback
  const walkersMeta = Array.from({ length: 10 }, (_, i) => ({
    baseX: (i % 2 === 0 ? 1 : -1) * (2.8 + (i % 4) * 2.3),
    baseZ: (i < 5 ? 1 : -1) * (2.8 + (i % 3) * 2.1),
    phase: i * 0.9,
  }));

  const riggedPeds: RiggedAgent[] = [];
  const riggedPets: RiggedAgent[] = [];
  let pedInstFallback: THREE.InstancedMesh | null = null;
  let petInstFallback: THREE.InstancedMesh | null = null;

  if (assets?.soldierGltf) {
    for (let i = 0; i < 6; i++) {
      const clone = SkeletonUtils.clone(assets.soldierGltf.scene);
      clone.scale.setScalar(0.42);
      const mixer = new THREE.AnimationMixer(clone);
      const walkClip = assets.soldierGltf.animations.find((a) => a.name.toLowerCase().includes('walk'));
      const runClip = assets.soldierGltf.animations.find((a) => a.name.toLowerCase().includes('run'));
      const walkAction = walkClip ? mixer.clipAction(walkClip) : undefined;
      const runAction = runClip ? mixer.clipAction(runClip) : undefined;
      walkAction?.play();
      group.add(clone);
      riggedPeds.push({ root: clone, mixer, walkAction, runAction, baseX: walkersMeta[i].baseX, baseZ: walkersMeta[i].baseZ, phase: walkersMeta[i].phase });
    }
  } else {
    pedInstFallback = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.11, 0.28, 4, 8),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.6 }),
      walkersMeta.length
    );
    group.add(pedInstFallback);
  }

  if (assets?.petGltf) {
    for (let i = 0; i < 3; i++) {
      const clone = SkeletonUtils.clone(assets.petGltf.scene);
      clone.scale.setScalar(0.35);
      const mixer = new THREE.AnimationMixer(clone);
      const walkClip = assets.petGltf.animations.find((a) => a.name.toLowerCase().includes('walk'));
      const runClip = assets.petGltf.animations.find((a) => a.name.toLowerCase().includes('run'));
      const walkAction = walkClip ? mixer.clipAction(walkClip) : undefined;
      const runAction = runClip ? mixer.clipAction(runClip) : undefined;
      walkAction?.play();
      group.add(clone);
      riggedPets.push({ root: clone, mixer, walkAction, runAction, baseX: walkersMeta[i].baseX + 0.4, baseZ: walkersMeta[i].baseZ + 0.4, phase: walkersMeta[i].phase });
    }
  } else {
    petInstFallback = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.28),
      new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.7 }),
      3
    );
    group.add(petInstFallback);
  }

  const getPedestrianAndPetPositions = (tSec: number, level: PursuitLevel): EntityPosition[] => {
    const fleeFactor = level >= 1 ? 2.6 : 0;
    return walkersMeta.map((w) => ({
      x: w.baseX + Math.sign(w.baseX) * fleeFactor + Math.sin(tSec * 1.2 + w.phase) * 0.4,
      z: w.baseZ + Math.sign(w.baseZ) * fleeFactor + Math.cos(tSec * 1.1 + w.phase) * 0.4,
    }));
  };

  const update = (tSec: number, dt: number, level: PursuitLevel, heliPos: EntityPosition | null) => {
    // Traffic signals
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

    // Trees wind + downwash
    let bIdx = 0;
    let pIdx = 0;
    trees.forEach((tr, idx) => {
      dummy.position.set(tr.x, 0.25, tr.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      let tiltX = Math.sin(tSec * 1.4 + idx) * 0.04;
      let tiltZ = Math.cos(tSec * 1.2 + idx) * 0.04;
      if (heliPos) {
        const d = Math.hypot(tr.x - heliPos.x, tr.z - heliPos.z);
        if (d < 6) {
          tiltX += ((tr.z - heliPos.z) / 6) * 0.24;
          tiltZ -= ((tr.x - heliPos.x) / 6) * 0.24;
        }
      }
      dummy.position.set(tr.x, 0.78 * tr.scale, tr.z);
      dummy.rotation.set(tiltX, idx, tiltZ);
      dummy.updateMatrix();
      if (tr.isPine) pineInst.setMatrixAt(pIdx++, dummy.matrix);
      else broadleafInst.setMatrixAt(bIdx++, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    broadleafInst.instanceMatrix.needsUpdate = true;
    pineInst.instanceMatrix.needsUpdate = true;

    // Ambient cars
    ambientCars.forEach((car, idx) => {
      const pullOver = level >= 1 ? 0.58 : 0;
      const p = (car.offset + (level >= 1 ? 0 : tSec * car.speed)) % 1;
      const a = pts[(car.segIndex + Math.floor(p * pts.length)) % pts.length];
      const b = pts[(car.segIndex + Math.floor(p * pts.length) + 1) % pts.length];
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      dummy.position.set((a.x + b.x) / 2 + Math.cos(yaw) * pullOver, 0.2, (a.z + b.z) / 2 - Math.sin(yaw) * pullOver);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      ambientCarInst.setMatrixAt(idx, dummy.matrix);
    });
    ambientCarInst.instanceMatrix.needsUpdate = true;

    // Rigged pedestrians & animals
    const fleeFactor = level >= 1 ? 2.6 : 0;
    for (const ped of riggedPeds) {
      if (level >= 1 && ped.runAction && !ped.runAction.isRunning()) {
        ped.walkAction?.stop();
        ped.runAction.play();
      } else if (level === 0 && ped.walkAction && !ped.walkAction.isRunning()) {
        ped.runAction?.stop();
        ped.walkAction.play();
      }
      ped.mixer.update(dt);
      ped.root.position.set(
        ped.baseX + Math.sign(ped.baseX) * fleeFactor + Math.sin(tSec * 1.2 + ped.phase) * 0.4,
        0.04,
        ped.baseZ + Math.sign(ped.baseZ) * fleeFactor + Math.cos(tSec * 1.1 + ped.phase) * 0.4
      );
      ped.root.rotation.y = Math.atan2(Math.sign(ped.baseX), Math.sign(ped.baseZ));
    }

    for (const pet of riggedPets) {
      if (level >= 1 && pet.runAction && !pet.runAction.isRunning()) {
        pet.walkAction?.stop();
        pet.runAction.play();
      } else if (level === 0 && pet.walkAction && !pet.walkAction.isRunning()) {
        pet.runAction?.stop();
        pet.walkAction.play();
      }
      pet.mixer.update(dt);
      pet.root.position.set(
        pet.baseX + Math.sign(pet.baseX) * fleeFactor + Math.sin(tSec * 1.5 + pet.phase) * 0.35,
        0.04,
        pet.baseZ + Math.sign(pet.baseZ) * fleeFactor + Math.cos(tSec * 1.3 + pet.phase) * 0.35
      );
    }

    if (pedInstFallback) {
      getPedestrianAndPetPositions(tSec, level).forEach((pos, idx) => {
        dummy.position.set(pos.x, 0.25, pos.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        pedInstFallback!.setMatrixAt(idx, dummy.matrix);
      });
      pedInstFallback.instanceMatrix.needsUpdate = true;
    }

    if (petInstFallback) {
      getPedestrianAndPetPositions(tSec, level).slice(0, 3).forEach((pos, idx) => {
        dummy.position.set(pos.x + 0.3, 0.1, pos.z + 0.25);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        petInstFallback!.setMatrixAt(idx, dummy.matrix);
      });
      petInstFallback.instanceMatrix.needsUpdate = true;
    }
  };

  const applySceneryDamage = (impactX: number, impactZ: number) => {
    for (const glass of shelterGlassMeshes) {
      if (Math.hypot(glass.position.x - impactX, glass.position.z - impactZ) < 6.5) {
        glass.visible = false;
      }
    }
    for (const sign of signMeshes) {
      if (Math.hypot(sign.position.x - impactX, sign.position.z - impactZ) < 6.5) {
        sign.rotation.z = 0.28;
      }
    }
  };

  const restoreScenery = () => {
    for (const glass of shelterGlassMeshes) glass.visible = true;
    for (const sign of signMeshes) sign.rotation.z = 0;
  };

  const dispose = () => {
    group.traverse((obj) => {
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
    group,
    update,
    applySceneryDamage,
    restoreScenery,
    getPedestrianAndPetPositions,
    getDrawStats: () => ({ instancedCount: 6 }),
    dispose,
  };
}
