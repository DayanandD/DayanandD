import * as THREE from 'three';

export interface ProceduralTextureSet {
  readonly roadMap: THREE.CanvasTexture;
  readonly roadRoughnessMap: THREE.CanvasTexture;
  readonly sidewalkMap: THREE.CanvasTexture;
  readonly smokeMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(): ProceduralTextureSet | null {
  if (typeof document === 'undefined') return null;

  // 1. Wet-asphalt road albedo + lane markings
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rctx = roadCanvas.getContext('2d')!;
  rctx.fillStyle = '#252B3B';
  rctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    rctx.fillRect(x, y, 2, 2);
  }
  // Yellow/white dashed center line & outer edge lines
  rctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  rctx.fillRect(10, 0, 4, 256);
  rctx.fillRect(242, 0, 4, 256);
  rctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
  for (let y = 8; y < 256; y += 44) {
    rctx.fillRect(126, y, 4, 24);
  }

  const roadMap = new THREE.CanvasTexture(roadCanvas);
  roadMap.wrapS = THREE.RepeatWrapping;
  roadMap.wrapT = THREE.RepeatWrapping;
  roadMap.colorSpace = THREE.SRGBColorSpace;

  // 2. Wet-asphalt roughness map (puddle variation)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 128;
  roughCanvas.height = 128;
  const rgCtx = roughCanvas.getContext('2d')!;
  rgCtx.fillStyle = '#555555';
  rgCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 14; i++) {
    const px = (i * 37) % 128;
    const py = (i * 61) % 128;
    const grad = rgCtx.createRadialGradient(px, py, 2, px, py, 18);
    grad.addColorStop(0, '#121212'); // glossy wet puddle
    grad.addColorStop(1, 'rgba(85,85,85,0)');
    rgCtx.fillStyle = grad;
    rgCtx.fillRect(0, 0, 128, 128);
  }
  const roadRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  roadRoughnessMap.wrapS = THREE.RepeatWrapping;
  roadRoughnessMap.wrapT = THREE.RepeatWrapping;

  // 3. Sidewalk paving texture
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 128;
  swCanvas.height = 128;
  const swCtx = swCanvas.getContext('2d')!;
  swCtx.fillStyle = '#333C52';
  swCtx.fillRect(0, 0, 128, 128);
  swCtx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  swCtx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, 128);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(128, i);
    swCtx.stroke();
  }
  const sidewalkMap = new THREE.CanvasTexture(swCanvas);
  sidewalkMap.wrapS = THREE.RepeatWrapping;
  sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.repeat.set(8, 8);
  sidewalkMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Soft radial smoke sprite
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 128;
  smCanvas.height = 128;
  const smCtx = smCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(226, 232, 240, 0.85)');
  smGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.42)');
  smGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 128, 128);
  const smokeMap = new THREE.CanvasTexture(smCanvas);

  return {
    roadMap,
    roadRoughnessMap,
    sidewalkMap,
    smokeMap,
    dispose: () => {
      roadMap.dispose();
      roadRoughnessMap.dispose();
      sidewalkMap.dispose();
      smokeMap.dispose();
    },
  };
}
