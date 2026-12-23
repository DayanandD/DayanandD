import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface LoadedCityAssets {
  readonly ferrariGltf: GLTF | null;
  readonly suspectCarGltf: GLTF | null;
  readonly tankGltf: GLTF | null;
  readonly helicopterGltf: GLTF | null;
  readonly ambulanceHelicopterGltf: GLTF | null;
  readonly petGltf: GLTF | null;
  readonly buildingGltf: GLTF | null;
  readonly soldierGltf: GLTF | null;
  readonly props: Readonly<Record<string, GLTF | null>>;
  readonly nightHdri: THREE.DataTexture | null;
  readonly asphaltDiff: THREE.Texture | null;
  readonly asphaltRough: THREE.Texture | null;
  readonly concreteDiff: THREE.Texture | null;
  readonly brickDiff: THREE.Texture | null;
  dispose: () => void;
}

export function wrapWithLOD(
  lod0: THREE.Object3D,
  lod1?: THREE.Object3D,
  lod2?: THREE.Object3D
): THREE.LOD {
  const lod = new THREE.LOD();
  lod.addLevel(lod0, 0);
  if (lod1) lod.addLevel(lod1, 140);
  if (lod2) lod.addLevel(lod2, 320);
  return lod;
}

export async function loadRealisticCityAssets(): Promise<LoadedCityAssets> {
  if (typeof window === 'undefined') {
    return {
      ferrariGltf: null,
      suspectCarGltf: null,
      tankGltf: null,
      helicopterGltf: null,
      ambulanceHelicopterGltf: null,
      petGltf: null,
      buildingGltf: null,
      soldierGltf: null,
      props: {},
      nightHdri: null,
      asphaltDiff: null,
      asphaltRough: null,
      concreteDiff: null,
      brickDiff: null,
      dispose: () => {},
    };
  }

  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(draco);

  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();

  const safeGltf = async (url: string): Promise<GLTF | null> => {
    try {
      return await gltfLoader.loadAsync(url);
    } catch {
      return null;
    }
  };

  const safeHdri = async (url: string): Promise<THREE.DataTexture | null> => {
    try {
      const hdr = await rgbeLoader.loadAsync(url);
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      return hdr;
    } catch {
      return null;
    }
  };

  const safeTex = async (url: string, srgb: boolean, repeat = 4): Promise<THREE.Texture | null> => {
    try {
      const tex = await texLoader.loadAsync(url);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    } catch {
      return null;
    }
  };

  const isLowQuality = new URLSearchParams(window.location.search).get('quality') === 'low';
  const propIds = isLowQuality
    ? []
    : [
        'tree_small_02',
        'dutch_ship_large_02',
        'fire_hydrant',
        'security_camera_01',
        'metal_trash_can',
        'CoffeeCart_01',
        'covered_car',
        'leipoldtia_schultzei',
        'namaqualand_boulder_02',
        'outdoor_table_chair_set_01',
        'round_wooden_table_01',
        'WetFloorSign_01',
        'wooden_picnic_table',
      ];

  const [
    ferrariGltf,
    suspectCarGltf,
    tankGltf,
    helicopterGltf,
    ambulanceHelicopterGltf,
    petGltf,
    buildingGltf,
    soldierGltf,
    nightHdri,
    asphaltDiff,
    asphaltRough,
    concreteDiff,
    brickDiff,
    ...propGltfs
  ] = await Promise.all([
    safeGltf('./assets/models/ferrari.glb'),
    safeGltf('./assets/models/suspect_car.glb'),
    safeGltf('./assets/models/tank.glb'),
    safeGltf('./assets/models/helicopter.glb'),
    safeGltf('./assets/models/anbulence_helicopter.glb'),
    safeGltf('./assets/models/pet.glb'),
    safeGltf('./assets/models/building.glb'),
    safeGltf('./assets/models/Soldier.glb'),
    safeHdri('./assets/hdri/moonless_golf_1k.hdr'),
    safeTex('./assets/textures/asphalt_diff_1k.jpg', true, 12),
    safeTex('./assets/textures/asphalt_rough_1k.jpg', false, 12),
    safeTex('./assets/textures/concrete_diff_1k.jpg', true, 4),
    safeTex('./assets/textures/brick_diff_1k.jpg', true, 4),
    ...propIds.map((id) => safeGltf(`./assets/models/props/${id}/${id}_1k.gltf`)),
  ]);

  const props: Record<string, GLTF | null> = {};
  propIds.forEach((id, i) => {
    props[id] = propGltfs[i] ?? null;
  });

  return {
    ferrariGltf,
    suspectCarGltf,
    tankGltf,
    helicopterGltf,
    ambulanceHelicopterGltf,
    petGltf,
    buildingGltf,
    soldierGltf,
    props,
    nightHdri,
    asphaltDiff,
    asphaltRough,
    concreteDiff,
    brickDiff,
    dispose: () => {
      draco.dispose();
      nightHdri?.dispose();
      asphaltDiff?.dispose();
      asphaltRough?.dispose();
      concreteDiff?.dispose();
      brickDiff?.dispose();
    },
  };
}
