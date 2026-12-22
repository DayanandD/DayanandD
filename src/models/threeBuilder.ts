import * as THREE from 'three';
import type { ModelPart, PartAnimateTag, VehicleModelDef } from './types.ts';

export interface BuiltThreeModel {
  readonly group: THREE.Group;
  readonly tagged: ReadonlyMap<PartAnimateTag, THREE.Mesh[]>;
  readonly tagSprite: THREE.Sprite | null;
}

function createGeometryForPart(part: ModelPart): THREE.BufferGeometry {
  const [sx, sy, sz] = part.size;
  if (part.shape === 'cylinder') {
    const geo = new THREE.CylinderGeometry(sx / 2, sx / 2, sy, 14);
    if (part.animate === 'wheel') {
      geo.rotateZ(Math.PI / 2);
    }
    return geo;
  }
  if (part.shape === 'prism') {
    return new THREE.ConeGeometry(sx / 2, sz, 4);
  }
  return new THREE.BoxGeometry(sx, sy, sz);
}

function createLabelSprite(label: string, accentColor: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 14, 26, 0.86)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 48, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, 2.35, 0);
  sprite.scale.set(3.2, 0.8, 1);
  return sprite;
}

export function buildThreeModel(
  model: VehicleModelDef,
  tagLabel?: string
): BuiltThreeModel {
  const group = new THREE.Group();
  const tagged = new Map<PartAnimateTag, THREE.Mesh[]>();

  for (const part of model.parts) {
    const geo = createGeometryForPart(part);
    const mat = new THREE.MeshPhysicalMaterial({
      color: part.color,
      emissive: part.emissive ?? '#000000',
      emissiveIntensity: part.emissive ? 1.15 : 0,
      roughness: part.animate === 'wheel' ? 0.65 : 0.24,
      metalness: part.animate === 'wheel' ? 0.35 : 0.55,
      clearcoat: part.opacity === undefined && part.animate !== 'wheel' ? 1.0 : 0,
      clearcoatRoughness: 0.12,
      transparent: part.opacity !== undefined,
      opacity: part.opacity ?? 1,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(part.position[0], part.position[1], part.position[2]);
    if (part.shape === 'prism') {
      mesh.rotation.x = Math.PI / 2;
    }
    mesh.castShadow = part.opacity === undefined;
    group.add(mesh);

    // Metallic rim hubcap on wheels for readability
    if (part.animate === 'wheel') {
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(part.size[0] * 0.28, part.size[0] * 0.28, part.size[1] + 0.03, 10),
        new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.85, roughness: 0.2 })
      );
      rim.rotation.z = Math.PI / 2;
      mesh.add(rim);
    }

    if (part.animate) {
      const list = tagged.get(part.animate) ?? [];
      list.push(mesh);
      tagged.set(part.animate, list);
    }
  }

  const accent = model.kind === 'thief' ? '#EF3340' : '#00E5FF';
  const tagSprite = tagLabel ? createLabelSprite(tagLabel, accent) : null;
  if (tagSprite) {
    group.add(tagSprite);
  }

  return { group, tagged, tagSprite };
}
