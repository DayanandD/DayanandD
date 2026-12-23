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

  // 5. Poly Haven CC0 Streetscape, Gardens, River Ships & Props (verified against real OSM water, bridges & buildings)
  const pointInPoly = (x: number, z: number, ptsPoly: readonly { x: number; z: number }[]): boolean => {
    let inside = false;
    for (let i = 0, j = ptsPoly.length - 1; i < ptsPoly.length; j = i++) {
      const xi = ptsPoly[i].x, zi = ptsPoly[i].z;
      const xj = ptsPoly[j].x, zj = ptsPoly[j].z;
      const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-6) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  };

  const isInWater = (x: number, z: number): boolean => {
    for (const wp of osmMap.waterPolygons) {
      if (pointInPoly(x, z, wp.points)) return true;
    }
    for (const wl of osmMap.waterwayLines) {
      const halfW = (wl.width ?? 120) * 0.56;
      for (let i = 0; i < wl.points.length - 1; i++) {
        if (distToSeg(x, z, wl.points[i].x, wl.points[i].z, wl.points[i + 1].x, wl.points[i + 1].z) < halfW) {
          return true;
        }
      }
    }
    return false;
  };

  const isNearBridge = (x: number, z: number, pad = 16): boolean => {
    for (const r of osmMap.roads) {
      if (!r.isBridge) continue;
      for (let i = 0; i < r.points.length - 1; i++) {
        if (distToSeg(x, z, r.points[i].x, r.points[i].z, r.points[i + 1].x, r.points[i + 1].z) < r.width * 0.5 + pad) {
          return true;
        }
      }
    }
    return false;
  };

  const buildingBoxes = osmMap.buildings
    .filter((b) => b.isCore)
    .map((b) => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of b.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      return { minX, maxX, minZ, maxZ, points: b.points };
    });

  const isInsideBuilding = (x: number, z: number): boolean => {
    for (const bb of buildingBoxes) {
      if (x >= bb.minX - 2 && x <= bb.maxX + 2 && z >= bb.minZ - 2 && z <= bb.maxZ + 2) {
        if (pointInPoly(x, z, bb.points)) return true;
      }
    }
    return false;
  };

  const isValidLandSpot = (x: number, z: number): boolean =>
    Math.hypot(x, z) < 820 && !isInWater(x, z) && !isNearBridge(x, z, 10) && !isInsideBuilding(x, z);

  // Sample 5 ship spots directly along the actual Sabarmati River waterway centerline, away from bridges
  const riverShipSpots: { x: number; z: number; yaw: number }[] = [];
  const mainRiver = osmMap.waterwayLines[0];
  if (mainRiver && mainRiver.points.length >= 2) {
    const segs: { ax: number; az: number; bx: number; bz: number; len: number }[] = [];
    let totalLen = 0;
    for (let i = 0; i < mainRiver.points.length - 1; i++) {
      const a = mainRiver.points[i], b = mainRiver.points[i + 1];
      if (Math.hypot((a.x + b.x) * 0.5, (a.z + b.z) * 0.5) > 780) continue;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len > 1) {
        segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, len });
        totalLen += len;
      }
    }
    const targetFracs = [0.12, 0.3, 0.52, 0.72, 0.88];
    for (const frac of targetFracs) {
      let targetD = frac * totalLen;
      for (const s of segs) {
        if (targetD <= s.len || s === segs[segs.length - 1]) {
          const u = Math.max(0, Math.min(1, targetD / Math.max(s.len, 1)));
          let sx = s.ax + (s.bx - s.ax) * u;
          let sz = s.az + (s.bz - s.az) * u;
          if (isNearBridge(sx, sz, 28)) {
            sz += 38;
          }
          riverShipSpots.push({ x: sx, z: sz, yaw: Math.atan2(s.bx - s.ax, s.bz - s.az) });
          break;
        }
        targetD -= s.len;
      }
    }
  }

  // Park / garden spots sampled cleanly inside each OSM park polygon
  const gardenSpots: { x: number; z: number; yaw: number }[] = [];
  for (let pIdx = 0; pIdx < osmMap.parks.length; pIdx++) {
    const pk = osmMap.parks[pIdx];
    if (pk.points.length < 3) continue;
    let cx = 0, cz = 0;
    for (const p of pk.points) {
      cx += p.x;
      cz += p.z;
    }
    cx /= pk.points.length;
    cz /= pk.points.length;
    if (isValidLandSpot(cx, cz)) {
      gardenSpots.push({ x: cx, z: cz, yaw: pIdx * 0.8 });
    }
    // Add perimeter/interior points inside large parks
    for (let k = 0; k < pk.points.length; k += Math.max(1, Math.floor(pk.points.length / 4))) {
      const mx = (cx + pk.points[k].x) * 0.5;
      const mz = (cz + pk.points[k].z) * 0.5;
      if (isValidLandSpot(mx, mz)) {
        gardenSpots.push({ x: mx, z: mz, yaw: (pIdx + k) * 0.7 });
      }
    }
  }
  if (gardenSpots.length === 0) {
    safeAnchors.filter((a) => isValidLandSpot(a.x, a.z)).forEach((a, i) => gardenSpots.push({ x: a.x, z: a.z, yaw: i }));
  }

  // Road-side spots along ALL core drivable roads (not just the pursuit loop)
  const roadSideSpots = (stride: number, sideDist: number, maxCount: number) => {
    const out: { x: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < osmMap.roads.length && out.length < maxCount; i += stride) {
      const r = osmMap.roads[i];
      if (!r.isDrivable || r.isBridge || r.points.length < 2) continue;
      const a = r.points[0], b = r.points[1];
      const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 6) continue;
      const nx = (-dz / len) * (r.width * 0.5 + sideDist);
      const nz = (dx / len) * (r.width * 0.5 + sideDist);
      const px = mx + nx, pz = mz + nz;
      if (isValidLandSpot(px, pz)) {
        out.push({ x: px, z: pz, yaw: Math.atan2(dx, dz) });
      }
    }
    return out;
  };

  // Every square, traffic signal, and crossing gets hydrants & dustbins on the kerb
  const squareAndSignalSpots: { x: number; z: number; yaw: number }[] = [
    ...signalNodes.filter((sn) => isValidLandSpot(sn.x + 3.5, sn.z)).map((sn, i) => ({ x: sn.x + 3.5, z: sn.z, yaw: i * 0.6 })),
    ...osmMap.crossings.filter((cr) => isValidLandSpot(cr.x + 3.5, cr.z)).slice(0, 14).map((cr, i) => ({ x: cr.x + 3.5, z: cr.z, yaw: i * 0.8 })),
    ...roadSideSpots(18, 2.2, 12),
  ];

  const isLowQuality = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('quality') === 'low';
  if (assets?.ferrariGltf && !isLowQuality) {
    for (const sp of roadSideSpots(55, 1.8, 4)) {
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
      targetHeight: 17.0,
      yPos: -0.35,
      spots: riverShipSpots,
    },
    {
      id: 'tree_small_02',
      targetHeight: 10.5,
      spots: [
        ...osmMap.trees.filter((t) => isValidLandSpot(t.x, t.z)).map((t, i) => ({ x: t.x, z: t.z, yaw: i * 0.7 })),
        ...gardenSpots.map((g, i) => ({ x: g.x + 4, z: g.z - 4, yaw: i * 0.9 })),
        ...roadSideSpots(5, 3.2, 90),
      ],
    },
    {
      id: 'leipoldtia_schultzei',
      targetHeight: 2.2,
      spots: [
        ...gardenSpots.map((g, i) => ({ x: g.x - 4, z: g.z + 3, yaw: i * 1.2 })),
        ...roadSideSpots(14, 2.6, 20),
      ],
    },
    {
      id: 'namaqualand_boulder_02',
      targetHeight: 2.6,
      spots: [
        ...gardenSpots.map((g, i) => ({ x: g.x + 5, z: g.z + 4, yaw: i * 1.5 })),
        ...roadSideSpots(24, 3.5, 10),
      ],
    },
    {
      id: 'wooden_picnic_table',
      targetHeight: 2.0,
      spots: gardenSpots.slice(0, 10).map((g, i) => ({ x: g.x + 2, z: g.z + 6, yaw: i * 0.7 })),
    },
    {
      id: 'outdoor_table_chair_set_01',
      targetHeight: 2.0,
      spots: gardenSpots.slice(0, 10).map((g, i) => ({ x: g.x - 6, z: g.z - 4, yaw: i * 1.1 })),
    },
    {
      id: 'round_wooden_table_01',
      targetHeight: 1.8,
      spots: gardenSpots.slice(0, 8).map((g, i) => ({ x: g.x + 7, z: g.z - 2, yaw: i * 0.5 })),
    },
    {
      id: 'CoffeeCart_01',
      targetHeight: 3.4,
      spots: gardenSpots.slice(0, 6).map((g, i) => ({ x: g.x - 2, z: g.z - 7, yaw: i * 1.4 })),
    },
    {
      id: 'fire_hydrant',
      targetHeight: 1.9,
      spots: squareAndSignalSpots.map((s) => ({ x: s.x + 1.2, z: s.z, yaw: s.yaw })),
    },
    {
      id: 'metal_trash_can',
      targetHeight: 1.9,
      spots: squareAndSignalSpots.map((s) => ({ x: s.x - 1.2, z: s.z, yaw: s.yaw })),
    },
    {
      id: 'security_camera_01',
      targetHeight: 1.4,
      yPos: 5.3,
      spots: signalNodes.filter((sn) => isValidLandSpot(sn.x, sn.z)).slice(0, 10).map((sn) => ({ x: sn.x, z: sn.z, yaw: 0 })),
    },
    {
      id: 'WetFloorSign_01',
      targetHeight: 1.7,
      spots: gardenSpots.slice(0, 6).map((g, i) => ({ x: g.x + 1, z: g.z + 2, yaw: i * 0.8 })),
    },
    {
      id: 'covered_car',
      targetHeight: 2.8,
      spots: roadSideSpots(12, 1.5, 32),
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
