import * as THREE from 'three';
import { wrapWithLOD, type LoadedCityAssets } from '../assets/assetRegistry.ts';
import type { ProceduralTextureSet } from '../city/textures.ts';
import { buildThreeModel, type BuiltThreeModel } from '../models/threeBuilder.ts';
import type { VehicleKind } from '../models/types.ts';
import { VEHICLE_MODELS } from '../models/vehicles.ts';
import type { CitySceneModel } from '../types.ts';
import { PursuitEffectsSystem } from './effects.ts';
import {
  firingEventsAt,
  hazardsAt,
  pursuitLevelAt,
  pursuitOutcomeAt,
  searchlightAt,
  unitsAt,
  type PursuitLevel,
  type PursuitOutcome,
  type PursuitUnitPose,
  type SearchlightState,
} from './timeline.ts';

const TAG_NAMES: Record<string, string> = {
  'thief-1': 'SUSPECT',
  'police-1': 'UNIT 1',
  'police-2': 'UNIT 2',
  'tank-1': 'ARMOR',
  'police-heli-1': 'AIR 1',
  'attack-heli-1': 'AIR 2',
  'police-heli-3': 'AIR 3',
};

function createVolumetricSearchlightMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#BAE6FD') },
      uOpacity: { value: 0.22 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float fresnel = pow(max(0.0, abs(dot(vNormalView, viewDir))), 1.7);
        float axial = smoothstep(0.0, 0.9, vUv.y);
        float alpha = axial * fresnel * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export interface PursuitActorsSystem {
  readonly group: THREE.Group;
  readonly effects: PursuitEffectsSystem;
  setTagsVisible: (visible: boolean) => void;
  update: (
    t: number,
    dt: number,
    textures: ProceduralTextureSet | null,
    onImpact?: (x: number, z: number) => void
  ) => {
    level: PursuitLevel;
    searchlight: SearchlightState;
    thiefPos: { x: number; z: number; yaw: number };
    heliPos: { x: number; y: number; z: number } | null;
    tankPos: { x: number; z: number; turretYaw: number } | null;
    isFiring: boolean;
    thiefKmh: number;
    activeUnitsCount: number;
    outcome: PursuitOutcome;
    units: readonly PursuitUnitPose[];
  };
  dispose: () => void;
}

export function createPursuitActors(
  sceneModel: CitySceneModel,
  assets: LoadedCityAssets | null = null
): PursuitActorsSystem {
  const group = new THREE.Group();
  const effects = new PursuitEffectsSystem();
  group.add(effects.group);

  const unitPool = new Map<string, BuiltThreeModel>();
  const isRealMap = 'isRealOsmMap' in sceneModel;
  let tagsVisible = false;
  let lastImpactKey = '';

  const normalizeGltfToLength = (sceneObj: THREE.Object3D, targetLen: number): THREE.Group => {
    const clone = sceneObj.clone(true);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const s = targetLen / maxDim;
    clone.scale.setScalar(s);
    clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
    const wrapper = new THREE.Group();
    wrapper.add(clone);
    return wrapper;
  };

  const getOrCreateUnit = (id: string, kind: VehicleKind): BuiltThreeModel => {
    let built = unitPool.get(id);
    if (!built) {
      built = buildThreeModel(VEHICLE_MODELS[kind], TAG_NAMES[id] ?? id.toUpperCase());
      const scaleFactor = isRealMap ? 3.2 : 1;
      let gltfRoot: THREE.Object3D | null = null;
      if (kind === 'thief' && (assets?.suspectCarGltf || assets?.ferrariGltf)) {
        gltfRoot = normalizeGltfToLength(
          (assets.suspectCarGltf ?? assets.ferrariGltf)!.scene,
          isRealMap ? 8.5 : 2.6
        );
      } else if (kind === 'tank' && assets?.tankGltf) {
        gltfRoot = normalizeGltfToLength(assets.tankGltf.scene, isRealMap ? 11.5 : 3.2);
      } else if (kind === 'policeHeli' && assets?.helicopterGltf) {
        gltfRoot = normalizeGltfToLength(assets.helicopterGltf.scene, isRealMap ? 14.0 : 3.8);
      } else if (kind === 'attackHeli' && (assets?.ambulanceHelicopterGltf || assets?.helicopterGltf)) {
        gltfRoot = normalizeGltfToLength(
          (assets.ambulanceHelicopterGltf ?? assets.helicopterGltf)!.scene,
          isRealMap ? 14.0 : 3.8
        );
      }

      if (gltfRoot) {
        const lod = wrapWithLOD(gltfRoot, built.group.clone());
        const wrapper = new THREE.Group();
        wrapper.add(lod);
        if (built.tagSprite) wrapper.add(built.tagSprite);
        built = { group: wrapper, tagged: built.tagged, tagSprite: built.tagSprite };
      } else if (isRealMap) {
        built.group.scale.setScalar(scaleFactor);
      }

      if (built.tagSprite) {
        built.tagSprite.visible = tagsVisible;
      }
      unitPool.set(id, built);
      group.add(built.group);
    }
    return built;
  };

  // Volumetric Searchlight Cone Shader + Ground Light Pool
  const coneGeo = new THREE.ConeGeometry(1, 1, 24, 1, true);
  coneGeo.translate(0, -0.5, 0);
  const coneMat = createVolumetricSearchlightMaterial();
  const searchlightCone = new THREE.Mesh(coneGeo, coneMat);
  searchlightCone.visible = false;
  group.add(searchlightCone);

  const searchlightPool = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  searchlightPool.rotation.x = -Math.PI / 2;
  searchlightPool.position.y = 0.055;
  searchlightPool.visible = false;
  group.add(searchlightPool);

  // Brief muzzle flash PointLight (illuminates nearby facades without mutating materials)
  const muzzleLight = new THREE.PointLight('#FDE047', 0, 12);
  group.add(muzzleLight);

  // Tracer line
  const tracerMat = new THREE.LineBasicMaterial({ color: '#FDE047' });
  const tracerGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
  ]);
  // Spike-strip hazard mesh (reused when hazardsAt(t) is active)
  const spikeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isRealMap ? 7.5 : 2.2, 0.14, 0.65),
    new THREE.MeshStandardMaterial({ color: '#F59E0B', emissive: '#D97706', emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 })
  );
  spikeMesh.visible = false;
  group.add(spikeMesh);

  const tracerLine = new THREE.Line(tracerGeo, tracerMat);
  tracerLine.visible = false;
  group.add(tracerLine);

  const setTagsVisible = (visible: boolean) => {
    tagsVisible = visible;
    for (const built of unitPool.values()) {
      if (built.tagSprite) built.tagSprite.visible = visible;
    }
  };

  const update = (
    t: number,
    dt: number,
    textures: ProceduralTextureSet | null,
    onImpact?: (x: number, z: number) => void
  ) => {
    effects.update(dt);
    const level = pursuitLevelAt(t);
    const activeUnits = unitsAt(t, sceneModel);
    const activeIds = new Set(activeUnits.map((u) => u.id));

    for (const [id, built] of unitPool) {
      built.group.visible = activeIds.has(id);
    }

    let thiefPos = { x: 0, z: 0, yaw: 0 };
    let heliPos: { x: number; y: number; z: number } | null = null;
    let tankPos: { x: number; z: number; turretYaw: number } | null = null;

    for (const u of activeUnits) {
      const built = getOrCreateUnit(u.id, u.kind);
      built.group.visible = true;
      const unitY =
        isRealMap && (u.kind === 'policeHeli' || u.kind === 'attackHeli') ? 68 : u.y;
      built.group.position.set(u.x, unitY, u.z);
      built.group.rotation.y = u.yaw + u.driftAngle;

      if (u.kind === 'thief') {
        thiefPos = { x: u.x, z: u.z, yaw: u.yaw };
      } else if (u.kind === 'tank') {
        tankPos = { x: u.x, z: u.z, turretYaw: u.turretYaw ?? u.yaw };
      }

      for (const w of built.tagged.get('wheel') ?? []) {
        w.rotation.x = t * 14;
      }
      for (const r of built.tagged.get('rotor') ?? []) {
        r.rotation.y = u.rotorAngle ?? t * 24;
      }
      for (const tr of built.tagged.get('tailRotor') ?? []) {
        tr.rotation.x = t * 32;
      }
      if (u.turretYaw !== undefined) {
        const relTurret = u.turretYaw - u.yaw;
        for (const tm of built.tagged.get('turret') ?? []) {
          tm.rotation.y = relTurret;
        }
        for (const bm of built.tagged.get('barrel') ?? []) {
          bm.rotation.y = relTurret;
          const recoil = u.firing ? -0.25 : 0;
          bm.position.set(
            Math.sin(relTurret) * (1.65 + recoil),
            1.14,
            Math.cos(relTurret) * (1.65 + recoil)
          );
        }
        for (const mm of built.tagged.get('muzzle') ?? []) {
          mm.visible = Boolean(u.firing);
          mm.position.set(Math.sin(relTurret) * 2.85, 1.14, Math.cos(relTurret) * 2.85);
        }
      } else {
        for (const mm of built.tagged.get('muzzle') ?? []) {
          mm.visible = Boolean(u.firing);
        }
      }

      if (u.sirenPhase) {
        const isRed = u.sirenPhase === 'red';
        for (const rb of built.tagged.get('lightBarRed') ?? []) {
          (rb.material as THREE.MeshPhysicalMaterial).emissiveIntensity = isRed ? 2.4 : 0.1;
        }
        for (const bb of built.tagged.get('lightBarBlue') ?? []) {
          (bb.material as THREE.MeshPhysicalMaterial).emissiveIntensity = isRed ? 0.1 : 2.4;
        }
      }

      if (u.hasSearchlight) {
        heliPos = { x: u.x, y: unitY, z: u.z };
      }
    }

    const searchlight = searchlightAt(t, sceneModel.pursuitLoop);
    if (heliPos) {
      const poolRadius = isRealMap ? searchlight.radius * 3.8 : searchlight.radius;
      searchlightCone.visible = true;
      searchlightPool.visible = true;
      searchlightPool.position.set(searchlight.targetX, 0.12, searchlight.targetZ);
      searchlightPool.scale.setScalar(poolRadius);
      (searchlightPool.material as THREE.MeshBasicMaterial).color.set(
        searchlight.locked ? '#FEF3C7' : '#E0F2FE'
      );

      const origin = new THREE.Vector3(heliPos.x, heliPos.y, heliPos.z);
      const target = new THREE.Vector3(searchlight.targetX, 0.1, searchlight.targetZ);
      const dist = origin.distanceTo(target);
      searchlightCone.position.copy(origin);
      searchlightCone.scale.set(poolRadius, dist, poolRadius);
      searchlightCone.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        target.clone().sub(origin).normalize()
      );
      coneMat.uniforms.uOpacity.value = searchlight.locked ? 0.28 : 0.18;
      coneMat.uniforms.uColor.value.set(searchlight.locked ? '#FEF3C7' : '#BAE6FD');
    } else {
      searchlightCone.visible = false;
      searchlightPool.visible = false;
    }

    const firing = firingEventsAt(t, sceneModel);
    if (firing.length > 0) {
      const ev = firing[0];
      tracerLine.visible = true;
      tracerMat.color.set(ev.color);
      const posAttr = tracerGeo.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, ev.originX, ev.originY, ev.originZ);
      posAttr.setXYZ(1, ev.targetX, ev.targetY, ev.targetZ);
      posAttr.needsUpdate = true;

      muzzleLight.position.set(ev.originX, ev.originY + 0.5, ev.originZ);
      muzzleLight.intensity = 6.0;
      muzzleLight.color.set(ev.color);

      const key = `${ev.unitId}-${Math.floor(t * 2)}`;
      if (key !== lastImpactKey) {
        lastImpactKey = key;
        effects.spawnRoadImpact(ev.targetX, ev.targetZ, textures);
        onImpact?.(ev.targetX, ev.targetZ);
      }
    } else {
      tracerLine.visible = false;
      muzzleLight.intensity = 0;
    }

    const activeHazards = hazardsAt(t, sceneModel);
    if (activeHazards.length > 0) {
      const hz = activeHazards[0];
      spikeMesh.visible = true;
      spikeMesh.position.set(hz.x, 0.12, hz.z);
      spikeMesh.rotation.y = hz.yaw + Math.PI / 2;
    } else {
      spikeMesh.visible = false;
    }

    const outcome = pursuitOutcomeAt(t);
    const thiefUnit = activeUnits.find((u) => u.kind === 'thief');
    return {
      level,
      searchlight,
      thiefPos,
      heliPos,
      tankPos,
      isFiring: firing.length > 0 || outcome.pitContactActive,
      thiefKmh: thiefUnit?.kmh ?? 110,
      activeUnitsCount: Math.max(0, activeUnits.length - 1),
      outcome,
      units: activeUnits,
    };
  };

  const dispose = () => {
    effects.dispose();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  };

  return { group, effects, setTagsVisible, update, dispose };
}
