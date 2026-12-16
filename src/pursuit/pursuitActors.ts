import * as THREE from 'three';
import type { CitySceneModel } from '../types.ts';
import {
  helicopterPoseAt,
  policePoseAt,
  searchlightAt,
  thiefPoseAt,
  type SearchlightState,
} from './timeline.ts';

export interface PursuitActorsSystem {
  readonly group: THREE.Group;
  update: (t: number) => SearchlightState;
  dispose: () => void;
}

function createCarMesh(isPolice: boolean): {
  group: THREE.Group;
  redBar?: THREE.Mesh;
  blueBar?: THREE.Mesh;
  sirenLight?: THREE.PointLight;
} {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isPolice ? '#111827' : '#09090B',
    roughness: 0.25,
    metalness: 0.75,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: isPolice ? '#F8FAFC' : '#18181B',
    roughness: 0.3,
    metalness: 0.5,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.92), bodyMat);
  chassis.position.y = 0.14;
  chassis.castShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.46), cabinMat);
  cabin.position.set(0, 0.28, -0.04);
  cabin.castShadow = true;
  group.add(cabin);

  if (!isPolice) {
    // Thief crimson/cyan underglow & speed-streak tail lights
    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 1.05),
      new THREE.MeshBasicMaterial({
        color: '#EF3340',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.03;
    group.add(underglow);

    const streak = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.04, 0.65),
      new THREE.MeshBasicMaterial({ color: '#00E5FF', transparent: true, opacity: 0.45 })
    );
    streak.position.set(0, 0.14, -0.72);
    group.add(streak);

    return { group };
  }

  // Police cruiser red/blue light bar + siren point light
  const redBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.1),
    new THREE.MeshBasicMaterial({ color: '#EF3340' })
  );
  redBar.position.set(-0.09, 0.38, -0.02);
  group.add(redBar);

  const blueBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.1),
    new THREE.MeshBasicMaterial({ color: '#00E5FF' })
  );
  blueBar.position.set(0.09, 0.38, -0.02);
  group.add(blueBar);

  const sirenLight = new THREE.PointLight('#EF3340', 1.8, 5.5);
  sirenLight.position.set(0, 0.65, 0);
  group.add(sirenLight);

  return { group, redBar, blueBar, sirenLight };
}

export function createPursuitActors(sceneModel: CitySceneModel): PursuitActorsSystem {
  const group = new THREE.Group();

  const thief = createCarMesh(false);
  group.add(thief.group);

  const cruisers = [0, 1, 2].map(() => {
    const c = createCarMesh(true);
    group.add(c.group);
    return c;
  });

  // Helicopter
  const heliGroup = new THREE.Group();
  const heliBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.32, 1.15),
    new THREE.MeshStandardMaterial({ color: '#18181B', metalness: 0.7, roughness: 0.3 })
  );
  heliGroup.add(heliBody);

  const rotorDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.15, 0.02, 20),
    new THREE.MeshBasicMaterial({ color: '#94A3B8', transparent: true, opacity: 0.32 })
  );
  rotorDisc.position.y = 0.25;
  heliGroup.add(rotorDisc);

  const navLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#EF3340' })
  );
  navLight.position.set(0, -0.18, 0.45);
  heliGroup.add(navLight);
  group.add(heliGroup);

  // Helicopter drop shadow on city roofs
  const heliShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 16),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35 })
  );
  heliShadow.rotation.x = -Math.PI / 2;
  heliShadow.position.y = 0.06;
  group.add(heliShadow);

  // Searchlight cone + road pool
  const coneGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  coneGeo.translate(0, -0.5, 0); // Tip at origin
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#E0F2FE',
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const searchlightCone = new THREE.Mesh(coneGeo, coneMat);
  group.add(searchlightCone);

  const searchlightPool = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  searchlightPool.rotation.x = -Math.PI / 2;
  searchlightPool.position.y = 0.05;
  group.add(searchlightPool);

  const update = (t: number): SearchlightState => {
    const thiefPose = thiefPoseAt(t, sceneModel.pursuitLoop);
    thief.group.position.set(thiefPose.x, 0.02, thiefPose.z);
    thief.group.rotation.y = thiefPose.yaw + thiefPose.driftAngle;

    cruisers.forEach((c, idx) => {
      const p = policePoseAt(idx, t, sceneModel.pursuitLoop);
      c.group.position.set(p.x, 0.02, p.z);
      c.group.rotation.y = p.yaw + p.driftAngle;

      const isRed = p.sirenPhase === 'red';
      if (c.redBar && c.blueBar && c.sirenLight) {
        (c.redBar.material as THREE.MeshBasicMaterial).color.set(isRed ? '#EF3340' : '#3F0A0F');
        (c.blueBar.material as THREE.MeshBasicMaterial).color.set(isRed ? '#082F49' : '#00E5FF');
        c.sirenLight.color.set(isRed ? '#EF3340' : '#00E5FF');
      }
    });

    const heli = helicopterPoseAt(t, sceneModel.helicopterLoop);
    heliGroup.position.set(heli.x, heli.y, heli.z);
    heliGroup.rotation.y = heli.yaw;
    rotorDisc.rotation.y = heli.rotorAngle;
    heliShadow.position.set(heli.x, 0.06, heli.z);

    const light = searchlightAt(t, sceneModel.pursuitLoop);
    searchlightPool.position.set(light.targetX, 0.05, light.targetZ);
    searchlightPool.scale.setScalar(light.radius);
    (searchlightPool.material as THREE.MeshBasicMaterial).color.set(
      light.locked ? '#EF3340' : '#BAE6FD'
    );
    (searchlightPool.material as THREE.MeshBasicMaterial).opacity = light.locked ? 0.52 : 0.34;

    // Orient cone from helicopter to searchlight target
    const origin = new THREE.Vector3(heli.x, heli.y - 0.15, heli.z);
    const target = new THREE.Vector3(light.targetX, 0.05, light.targetZ);
    const dist = origin.distanceTo(target);
    searchlightCone.position.copy(origin);
    searchlightCone.scale.set(light.radius, dist, light.radius);
    searchlightCone.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      target.clone().sub(origin).normalize()
    );
    coneMat.opacity = light.locked ? 0.28 : 0.16;
    coneMat.color.set(light.locked ? '#FCA5A5' : '#E0F2FE');

    return light;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return { group, update, dispose };
}
