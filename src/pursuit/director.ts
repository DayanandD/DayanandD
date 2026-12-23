import * as THREE from 'three';

export type CameraMode = 'overview' | 'followThief' | 'helicopter' | 'tank' | 'cinematic';

export type QualityTier = 'low' | 'medium' | 'high' | 'cinematic';

export interface QualityConfig {
  readonly tier: QualityTier;
  readonly pixelRatioMax: number;
  readonly shadows: boolean;
  readonly shadowMapSize: number;
  readonly bloom: boolean;
  readonly bloomStrength: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityConfig> = {
  low: { tier: 'low', pixelRatioMax: 1.0, shadows: false, shadowMapSize: 512, bloom: false, bloomStrength: 0 },
  medium: { tier: 'medium', pixelRatioMax: 1.5, shadows: true, shadowMapSize: 1024, bloom: true, bloomStrength: 0.14 },
  high: { tier: 'high', pixelRatioMax: 2.0, shadows: true, shadowMapSize: 2048, bloom: true, bloomStrength: 0.18 },
  cinematic: { tier: 'cinematic', pixelRatioMax: 2.0, shadows: true, shadowMapSize: 2048, bloom: true, bloomStrength: 0.24 },
};

export function detectQualityTier(search = ''): QualityTier {
  const params = new URLSearchParams(search);
  const override = params.get('quality');
  if (override === 'low' || override === 'medium' || override === 'high' || override === 'cinematic') {
    return override;
  }
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
    return 'medium';
  }
  return 'high';
}

/**
 * Computes elevated 38-degree three-quarter PerspectiveCamera position
 * auto-fitted so the city fills >= 70% of both landscape and portrait viewports.
 */
export function computeOverviewCamera(
  bounds: { cityWidth: number; cityDepth: number },
  aspect: number,
  fovDeg = 35
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const isRealMap = bounds.cityWidth > 150;
  const radius = Math.hypot(bounds.cityWidth, bounds.cityDepth) * (isRealMap ? 0.34 : 0.44);
  const vFovRad = (fovDeg * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * Math.max(0.4, aspect));
  const limitingFov = Math.min(vFovRad, hFovRad);
  const dist = (radius / Math.sin(limitingFov / 2)) * (isRealMap ? 0.78 : 0.88);

  // 38-degree elevation, three-quarter azimuth
  const elev = (38 * Math.PI) / 180;
  const azim = (40 * Math.PI) / 180;
  const horiz = dist * Math.cos(elev);

  return {
    position: new THREE.Vector3(Math.sin(azim) * horiz, dist * Math.sin(elev), Math.cos(azim) * horiz),
    target: new THREE.Vector3(0, isRealMap ? 12 : 1.2, 0),
  };
}

export interface DirectorFrameInput {
  mode: CameraMode;
  tSec: number;
  reducedMotion: boolean;
  thiefPos: { x: number; z: number; yaw: number };
  heliPos: { x: number; y: number; z: number } | null;
  tankPos: { x: number; z: number; turretYaw: number } | null;
  isFiring: boolean;
  bounds: { cityWidth: number; cityDepth: number };
  aspect: number;
}

export function applyCameraDirector(
  camera: THREE.PerspectiveCamera,
  controlsTarget: THREE.Vector3,
  input: DirectorFrameInput
): { timeScale: number; letterbox: boolean } {
  let effectiveMode = input.mode;
  let letterbox = false;
  let timeScale = 1.0;

  if (input.mode === 'cinematic') {
    letterbox = true;
    const shotIdx = Math.floor(input.tSec / 6) % 4;
    effectiveMode = (['overview', 'followThief', 'helicopter', 'tank'] as const)[shotIdx];
    if (input.isFiring && !input.reducedMotion) {
      timeScale = 0.5;
    }
  }

  const camScale = input.bounds.cityWidth > 150 ? 2.5 : 1;
  const desiredPos = camera.position.clone();
  const desiredTarget = controlsTarget.clone();

  if (effectiveMode === 'followThief') {
    const backX = input.thiefPos.x - Math.sin(input.thiefPos.yaw) * 11 * camScale;
    const backZ = input.thiefPos.z - Math.cos(input.thiefPos.yaw) * 11 * camScale;
    desiredPos.set(backX, 5.2 * camScale, backZ);
    desiredTarget.set(input.thiefPos.x, 1.5 * camScale, input.thiefPos.z);
  } else if (effectiveMode === 'helicopter' && input.heliPos) {
    desiredPos.set(
      input.heliPos.x + 12 * camScale,
      input.heliPos.y + 4 * camScale,
      input.heliPos.z + 12 * camScale
    );
    desiredTarget.set(input.thiefPos.x, 1.5 * camScale, input.thiefPos.z);
  } else if (effectiveMode === 'tank' && input.tankPos) {
    const bx = input.tankPos.x - Math.sin(input.tankPos.turretYaw) * 9 * camScale;
    const bz = input.tankPos.z - Math.cos(input.tankPos.turretYaw) * 9 * camScale;
    desiredPos.set(bx, 4.4 * camScale, bz);
    desiredTarget.set(input.thiefPos.x, 1.1 * camScale, input.thiefPos.z);
  } else if (input.mode === 'cinematic') {
    const ov = computeOverviewCamera(input.bounds, input.aspect, 35);
    const orbitAngle = input.tSec * 0.14;
    const r = Math.hypot(ov.position.x, ov.position.z);
    desiredPos.set(Math.sin(orbitAngle) * r, ov.position.y, Math.cos(orbitAngle) * r);
    desiredTarget.copy(ov.target);
  }

  if (effectiveMode !== 'overview' || input.mode === 'cinematic') {
    const blend = input.reducedMotion ? 1.0 : 0.18;
    camera.position.lerp(desiredPos, blend);
    controlsTarget.lerp(desiredTarget, blend);
  }

  if (input.isFiring && !input.reducedMotion && input.mode !== 'overview') {
    camera.position.x += Math.sin(input.tSec * 45) * 0.18;
    camera.position.y += Math.cos(input.tSec * 38) * 0.12;
  }

  return { timeScale, letterbox };
}
