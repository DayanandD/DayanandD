import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadRealisticCityAssets } from './assets/assetRegistry.ts';
import { buildLivingCity } from './city/cityBuilder.ts';
import { buildCitySceneModel } from './city/sceneModel.ts';
import { buildStreetscape } from './city/streetscape.ts';
import { createProceduralTextures } from './city/textures.ts';
import { CITY_THEMES, TIME_OF_DAY_PRESETS, type TimeOfDay } from './city/themes.ts';
import { validateContributionData } from './github/validation.ts';
import { parseOsmSnapshot } from './map/osmLoader.ts';
import { buildRealMapCityScene } from './map/realMapScene.ts';
import { PursuitAudioController } from './pursuit/audio.ts';
import {
  applyCameraDirector,
  computeOverviewCamera,
  detectQualityTier,
  QUALITY_PRESETS,
  type CameraMode,
  type QualityTier,
} from './pursuit/director.ts';
import { createPursuitActors } from './pursuit/pursuitActors.ts';
import {
  LOOP_SECONDS,
  speechAt,
  theftScheduleFor,
  type PursuitLevel,
} from './pursuit/timeline.ts';
import type { ContributionCalendarData, ContributionDay, ThemeMode } from './types.ts';

declare global {
  interface Window {
    __renderFrame?: (tSec: number, camMode?: CameraMode) => {
      level: PursuitLevel;
      drawCalls: number;
    };
  }
}

const LEVEL_TIME_WINDOWS: Record<Exclude<PursuitLevel, 0>, number> = {
  1: 8.0,
  2: 26.0,
  3: 46.0,
  4: 68.0,
  5: 90.0,
};

async function loadRealContributionData(): Promise<ContributionCalendarData> {
  const res = await fetch('./contributions.json');
  if (!res.ok) {
    throw new Error(`Failed to load ./contributions.json (HTTP ${res.status}).`);
  }
  const raw = (await res.json()) as ContributionCalendarData;
  const frozen = Object.freeze({
    ...raw,
    days: Object.freeze(raw.days.map((d) => Object.freeze({ ...d }))),
  });
  validateContributionData(frozen);
  return frozen;
}

async function bootstrap(): Promise<void> {
  const errorBanner = document.getElementById('error-banner') as HTMLDivElement;

  let data: ContributionCalendarData;
  try {
    data = await loadRealContributionData();
  } catch (err) {
    errorBanner.textContent = err instanceof Error ? err.message : String(err);
    errorBanner.classList.remove('hidden');
    return;
  }

  let sceneModel = buildCitySceneModel(data);
  try {
    const osmRes = await fetch('./data/map/sabarmati-ahmedabad.osm.json');
    if (osmRes.ok) {
      const osmRaw = await osmRes.json();
      const osmMap = parseOsmSnapshot(osmRaw);
      sceneModel = buildRealMapCityScene(data, osmMap);
    }
  } catch (err) {
    console.warn('Falling back to grid sceneModel; OSM snapshot load failed:', err);
  }
  const isRealMap = 'isRealOsmMap' in sceneModel;
  const theftSchedule = theftScheduleFor(sceneModel.plots, sceneModel.pursuitLoop);
  const audio = new PursuitAudioController();
  const textures = createProceduralTextures();
  const assets = await loadRealisticCityAssets();

  const canvas = document.getElementById('city-canvas') as HTMLCanvasElement;
  const tooltipEl = document.getElementById('tooltip') as HTMLDivElement;
  const subtitleEl = document.getElementById('profile-subtitle') as HTMLParagraphElement;
  const statTotalEl = document.getElementById('stat-total') as HTMLElement;
  const statStreakEl = document.getElementById('stat-streak') as HTMLElement;
  const statEmptyEl = document.getElementById('stat-empty') as HTMLElement;
  const statFpsEl = document.getElementById('stat-fps') as HTMLElement;
  const starDisplayEl = document.getElementById('star-display') as HTMLElement;
  const captionBannerEl = document.getElementById('caption-banner') as HTMLDivElement;
  const lbTop = document.getElementById('letterbox-top') as HTMLDivElement;
  const lbBot = document.getElementById('letterbox-bottom') as HTMLDivElement;

  const selectQuality = document.getElementById('select-quality') as HTMLSelectElement;
  const btnTags = document.getElementById('btn-tags') as HTMLButtonElement;
  const btnHudToggle = document.getElementById('btn-hud-toggle') as HTMLButtonElement;
  const pursuitHudPanel = document.getElementById('pursuit-hud-panel') as HTMLElement;
  const hudSpeedEl = document.getElementById('hud-speed') as HTMLElement;
  const hudUnitsEl = document.getElementById('hud-units') as HTMLElement;
  const hudOutcomeEl = document.getElementById('hud-outcome') as HTMLElement;
  const hudEvadeFillEl = document.getElementById('hud-evade-fill') as HTMLElement;
  const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement | null;
  const minimapCtx = minimapCanvas?.getContext('2d') ?? null;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
  const selectTod = document.getElementById('select-tod') as HTMLSelectElement;
  const btnResetCam = document.getElementById('btn-reset-cam') as HTMLButtonElement;
  const btnReadmePreview = document.getElementById('btn-readme-preview') as HTMLButtonElement;
  const readmeModal = document.getElementById('readme-modal') as HTMLDivElement;
  const modalBackdrop = document.getElementById('modal-backdrop') as HTMLDivElement;
  const btnCloseModal = document.getElementById('btn-close-modal') as HTMLButtonElement;
  const btnGhTheme = document.getElementById('btn-gh-theme') as HTMLButtonElement;
  const readmeBody = document.getElementById('readme-preview-body') as HTMLDivElement;
  const previewHeaderImg = document.getElementById('preview-header-img') as HTMLImageElement | null;
  const levelBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-level]'));
  const camBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cam]'));

  subtitleEl.textContent = `${data.days.length} days · ${sceneModel.totalWeeks} weeks · Source: GitHub`;
  statTotalEl.textContent = data.actualContributionCount.toLocaleString();
  statStreakEl.textContent = `${data.currentStreak}d`;
  statEmptyEl.textContent = `${data.emptyContributionDaysCount} days`;

  let currentTheme: ThemeMode = 'night';
  let qualityTier: QualityTier = detectQualityTier(window.location.search);
  selectQuality.value = qualityTier;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = assets.nightHdri
    ? pmrem.fromEquirectangular(assets.nightHdri)
    : pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = assets.nightHdri ? 0.85 : 0.42;
  pmrem.dispose();
  const initialPalette = CITY_THEMES[currentTheme];
  const fogDensity = isRealMap ? TIME_OF_DAY_PRESETS.night.fogDensity : 0.0065;
  scene.background = assets.nightHdri ? envRT.texture : new THREE.Color(initialPalette.background);
  scene.backgroundBlurriness = assets.nightHdri ? 0.08 : 0;
  scene.backgroundIntensity = assets.nightHdri ? 0.65 : 1;
  scene.fog = new THREE.FogExp2(TIME_OF_DAY_PRESETS.night.fogColor, fogDensity);

  // Physical Preetham Sky dome for realistic Daylight, Golden Hour, and Dusk
  const sky = new Sky();
  sky.scale.setScalar(9000);
  sky.visible = false;
  scene.add(sky);

  // Starfield sky backdrop
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    starPos[i * 3] = ((i * 97) % 180) - 90;
    starPos[i * 3 + 1] = 24 + ((i * 53) % 45);
    starPos[i * 3 + 2] = ((i * 131) % 180) - 90;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: '#E2E8F0', size: 0.35, transparent: true, opacity: 0.65 })
  );
  scene.add(starPoints);

  const aspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.PerspectiveCamera(35, aspect, isRealMap ? 2.0 : 0.5, isRealMap ? 4500 : 320);
  const overviewPose = computeOverviewCamera(sceneModel.bounds, aspect, 35);
  camera.position.copy(overviewPose.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = isRealMap ? 28 : 12;
  controls.maxDistance = isRealMap ? 1700 : 130;
  controls.target.copy(overviewPose.target);

  // Lifted lighting + rim light for clear vehicle & building silhouettes
  const ambientLight = new THREE.AmbientLight(initialPalette.ambientColor, initialPalette.ambientIntensity);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(initialPalette.hemiSky, initialPalette.hemiGround, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(initialPalette.sunColor, initialPalette.sunIntensity);
  const shadowSpan = isRealMap ? 680 : 38;
  sunLight.position.set(isRealMap ? 320 : 28, isRealMap ? 520 : 46, isRealMap ? 260 : 22);
  sunLight.castShadow = true;
  sunLight.shadow.camera.near = isRealMap ? 50 : 5;
  sunLight.shadow.camera.far = isRealMap ? 1800 : 140;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#00E5FF', 0.65);
  rimLight.position.set(-30, 18, -28);
  scene.add(rimLight);

  const city = buildLivingCity(sceneModel, currentTheme, textures, assets);
  scene.add(city.root);

  const streetscape = buildStreetscape(sceneModel, textures, assets);
  scene.add(streetscape.group);

  const pursuit = createPursuitActors(sceneModel, assets);
  scene.add(pursuit.group);

  // Post-processing Composer (restrained selective bloom + SMAA anti-aliasing)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.18,
    0.35,
    0.88
  );
  const smaaPass = new SMAAPass(window.innerWidth, window.innerHeight);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(smaaPass);
  composer.addPass(outputPass);

  const applyQuality = (tier: QualityTier) => {
    qualityTier = tier;
    const cfg = QUALITY_PRESETS[tier];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax));
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = cfg.shadows;
    sunLight.castShadow = cfg.shadows;
    bloomPass.enabled = cfg.bloom;
    bloomPass.strength = cfg.bloomStrength;
    smaaPass.enabled = tier === 'high' || tier === 'cinematic';
  };
  applyQuality(qualityTier);

  selectQuality.addEventListener('change', () => {
    applyQuality(selectQuality.value as QualityTier);
  });

  const debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1';
  const telemetryCard = document.getElementById('telemetry-card');
  if (telemetryCard && debugEnabled) {
    telemetryCard.removeAttribute('hidden');
  }

  const mobileToggle = document.getElementById('mobile-controls-toggle');
  const controlsPanel = document.getElementById('controls-panel');
  mobileToggle?.addEventListener('click', () => {
    const open = controlsPanel?.classList.toggle('mobile-open') ?? false;
    mobileToggle.setAttribute('aria-expanded', String(open));
  });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isPaused = reducedMotion;
  let lockedLevel: Exclude<PursuitLevel, 0> | null = null;
  let cameraMode: CameraMode = 'overview';
  let tagsOn = false;
  let simTime = 5.0;
  let lastFrameMs = performance.now();
  let fpsCounter = 0;
  let fpsAccum = 0;

  if (isPaused) btnPause.textContent = 'Resume';

  levelBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      levelBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const val = btn.getAttribute('data-level');
      if (val === 'auto') {
        lockedLevel = null;
      } else {
        const lvl = Number(val) as Exclude<PursuitLevel, 0>;
        lockedLevel = lvl;
        simTime = LEVEL_TIME_WINDOWS[lvl];
      }
    });
  });

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      camBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      cameraMode = (btn.getAttribute('data-cam') as CameraMode) ?? 'overview';
      if (cameraMode === 'overview') {
        const ov = computeOverviewCamera(sceneModel.bounds, window.innerWidth / window.innerHeight, 35);
        camera.position.copy(ov.position);
        controls.target.copy(ov.target);
        controls.update();
      }
    });
  });

  btnTags.addEventListener('click', () => {
    tagsOn = !tagsOn;
    pursuit.setTagsVisible(tagsOn);
    btnTags.textContent = tagsOn ? 'Tags: On' : 'Tags: Off';
  });

  btnPause.addEventListener('click', () => {
    isPaused = !isPaused;
    btnPause.textContent = isPaused ? 'Resume' : 'Pause';
  });

  btnSound.addEventListener('click', () => {
    const enabled = audio.toggle();
    btnSound.textContent = enabled ? 'Sound: On' : 'Sound: Off';
  });

  const setTimeOfDay = (tod: TimeOfDay) => {
    const preset = TIME_OF_DAY_PRESETS[tod];
    const mode: ThemeMode = tod === 'night' || tod === 'dusk' ? 'night' : 'day';
    currentTheme = mode;
    document.body.setAttribute('data-theme', mode);

    const phi = THREE.MathUtils.degToRad(90 - preset.sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(preset.sunAzimuthDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);

    sky.visible = preset.usePhysicalSky;
    if (preset.usePhysicalSky) {
      const uniforms = sky.material.uniforms;
      uniforms['turbidity'].value = preset.skyTurbidity;
      uniforms['rayleigh'].value = preset.skyRayleigh;
      uniforms['mieCoefficient'].value = 0.004;
      uniforms['mieDirectionalG'].value = 0.8;
      uniforms['sunPosition'].value.copy(sunDir);
      scene.background = null;
      scene.environmentIntensity = tod === 'day' ? 0.35 : 0.5;
    } else {
      scene.background = assets.nightHdri ? envRT.texture : new THREE.Color(CITY_THEMES.night.background);
      scene.environmentIntensity = assets.nightHdri ? 0.85 : 0.42;
    }

    scene.fog = new THREE.FogExp2(preset.fogColor, isRealMap ? preset.fogDensity : 0.0065);
    ambientLight.color.set(preset.ambientColor);
    ambientLight.intensity = preset.ambientIntensity;
    hemiLight.color.set(preset.hemiSky);
    hemiLight.groundColor.set(preset.hemiGround);
    hemiLight.intensity = preset.hemiIntensity;
    sunLight.color.set(preset.sunColor);
    sunLight.intensity = preset.sunIntensity;
    const sunDist = isRealMap ? 720 : 58;
    sunLight.position.copy(sunDir).multiplyScalar(sunDist);
    rimLight.intensity = tod === 'night' ? 0.65 : 0.12;
    renderer.toneMappingExposure = preset.exposure;
    bloomPass.threshold = preset.bloomThreshold;
    bloomPass.strength = QUALITY_PRESETS[qualityTier].bloom ? preset.bloomStrength : 0;

    starPoints.visible = tod === 'night';
    city.applyTheme(mode);
    selectTod.value = tod;
  };
  selectTod.addEventListener('change', () => setTimeOfDay(selectTod.value as TimeOfDay));
  const initialTod = new URLSearchParams(window.location.search).get('tod') as TimeOfDay | null;
  if (initialTod && initialTod in TIME_OF_DAY_PRESETS) {
    setTimeOfDay(initialTod);
  }

  btnResetCam.addEventListener('click', () => {
    cameraMode = 'overview';
    camBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-cam') === 'overview'));
    const ov = computeOverviewCamera(sceneModel.bounds, window.innerWidth / window.innerHeight, 35);
    camera.position.copy(ov.position);
    controls.target.copy(ov.target);
    controls.update();
  });

  btnReadmePreview.addEventListener('click', () => readmeModal.classList.remove('hidden'));
  const closeModal = () => readmeModal.classList.add('hidden');
  btnCloseModal.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', closeModal);
  btnGhTheme.addEventListener('click', () => {
    const isDark = readmeBody.getAttribute('data-gh-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    readmeBody.setAttribute('data-gh-theme', next);
    if (previewHeaderImg) {
      previewHeaderImg.src = next === 'dark' ? '/output/profile-header-dark.svg' : '/output/profile-header.svg';
    }
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onPointerMove = (event: PointerEvent) => {
    if (!readmeModal.classList.contains('hidden')) {
      tooltipEl.classList.add('hidden');
      return;
    }
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(city.interactiveMeshes, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData as { day?: ContributionDay; plot?: { day?: ContributionDay } };
      const day = ud.day ?? ud.plot?.day;
      if (day) {
        tooltipEl.innerHTML = `<strong>${day.date}</strong> · ${day.count} contribution${day.count === 1 ? '' : 's'}${day.count === 0 ? ' (Empty Plot)' : ''}`;
        tooltipEl.style.left = `${event.clientX}px`;
        tooltipEl.style.top = `${event.clientY}px`;
        tooltipEl.classList.remove('hidden');
        return;
      }
    }
    tooltipEl.classList.add('hidden');
  };
  window.addEventListener('pointermove', onPointerMove);

  const onResize = () => {
    const a = window.innerWidth / window.innerHeight;
    camera.aspect = a;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    if (cameraMode === 'overview') {
      const ov = computeOverviewCamera(sceneModel.bounds, a, 35);
      camera.position.copy(ov.position);
      controls.target.copy(ov.target);
    }
  };
  window.addEventListener('resize', onResize);

  let hudVisible = true;
  btnHudToggle?.addEventListener('click', () => {
    hudVisible = !hudVisible;
    pursuitHudPanel.classList.toggle('hidden', !hudVisible);
    btnHudToggle.textContent = hudVisible ? 'HUD: On' : 'HUD: Off';
  });

  const drawMinimap = (units: readonly { kind: string; x: number; z: number }[]) => {
    if (!minimapCtx || !minimapCanvas || !hudVisible) return;
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const { minX, maxX, minZ, maxZ } = sceneModel.bounds;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const toMap = (x: number, z: number): [number, number] => [
      ((x - minX) / span) * (w - 16) + 8,
      ((z - minZ) / span) * (h - 16) + 8,
    ];

    minimapCtx.clearRect(0, 0, w, h);
    minimapCtx.fillStyle = '#090d16';
    minimapCtx.fillRect(0, 0, w, h);

    // Sabarmati River band
    minimapCtx.strokeStyle = '#0e4a6f';
    minimapCtx.lineWidth = 8;
    minimapCtx.beginPath();
    const [rx1, ry1] = toMap(-40, minZ);
    const [rx2, ry2] = toMap(40, maxZ);
    minimapCtx.moveTo(rx1, ry1);
    minimapCtx.lineTo(rx2, ry2);
    minimapCtx.stroke();

    // Closed 4-district pursuit route
    const pts = sceneModel.pursuitLoop.points;
    if (pts.length > 1) {
      minimapCtx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      minimapCtx.lineWidth = 1.5;
      minimapCtx.beginPath();
      pts.forEach((p, idx) => {
        const [mx, my] = toMap(p.x, p.z);
        if (idx === 0) minimapCtx.moveTo(mx, my);
        else minimapCtx.lineTo(mx, my);
      });
      minimapCtx.closePath();
      minimapCtx.stroke();
    }

    // Units
    for (const u of units) {
      const [ux, uy] = toMap(u.x, u.z);
      minimapCtx.fillStyle =
        u.kind === 'thief'
          ? '#EF3340'
          : u.kind === 'police'
            ? '#00E5FF'
            : u.kind === 'tank'
              ? '#F59E0B'
              : '#E2E8F0';
      minimapCtx.beginPath();
      minimapCtx.arc(ux, uy, u.kind === 'thief' ? 3.5 : 2.5, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  };

  const stepAndRender = (tSec: number, dt: number, modeOverride?: CameraMode) => {
    if (tSec >= 114 || tSec < 0.5) {
      streetscape.restoreScenery();
      pursuit.effects.restoreAll();
    }
    city.updateEmptyMarkers(tSec, theftSchedule);
    const state = pursuit.update(tSec, dt, textures, (ix, iz) => {
      streetscape.applySceneryDamage(ix, iz);
    });
    pursuit.effects.clearWhenIdle(state.level > 0);
    streetscape.update(tSec, dt, state.level, state.heliPos);

    hudSpeedEl.textContent = `${state.thiefKmh} km/h`;
    hudUnitsEl.textContent = `${state.activeUnitsCount}`;
    hudOutcomeEl.textContent = state.outcome.label;
    hudEvadeFillEl.style.width = `${Math.round(state.outcome.evadeProgress * 100)}%`;
    drawMinimap(state.units);

    const dir = applyCameraDirector(camera, controls.target, {
      mode: modeOverride ?? cameraMode,
      tSec,
      reducedMotion,
      thiefPos: state.thiefPos,
      heliPos: state.heliPos,
      tankPos: state.tankPos,
      isFiring: state.isFiring,
      bounds: sceneModel.bounds,
      aspect: window.innerWidth / window.innerHeight,
    });

    lbTop.classList.toggle('hidden', !dir.letterbox);
    lbBot.classList.toggle('hidden', !dir.letterbox);

    starDisplayEl.textContent = '★'.repeat(state.level) + '☆'.repeat(5 - state.level);
    const speech = speechAt(tSec);
    if (speech) {
      captionBannerEl.textContent = `Level ${speech.level}: "${speech.line}"`;
      captionBannerEl.classList.remove('hidden');
    } else {
      captionBannerEl.classList.add('hidden');
    }
    audio.update(state.level, speech?.line ?? null, tSec);

    controls.update();
    renderer.info.reset();
    if (QUALITY_PRESETS[qualityTier].bloom) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    return { level: state.level, timeScale: dir.timeScale };
  };

  // Deterministic frame hook for Playwright + SwiftShader README capture
  window.__renderFrame = (tSec: number, camMode?: CameraMode) => {
    isPaused = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    simTime = tSec % LOOP_SECONDS;
    const res = stepAndRender(simTime, 0.05, camMode ?? 'cinematic');
    return { level: res.level, drawCalls: renderer.info.render.calls };
  };

  let rafId = 0;
  let lastScale = 1.0;

  const tick = () => {
    rafId = requestAnimationFrame(tick);
    const nowMs = performance.now();
    const rawDt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;

    fpsCounter++;
    fpsAccum += rawDt;
    if (fpsAccum >= 0.5) {
      const fps = Math.round(fpsCounter / fpsAccum);
      statFpsEl.textContent = `${fps} fps · ${renderer.info.render.calls} draws`;
      fpsCounter = 0;
      fpsAccum = 0;
    }

    if (!isPaused) {
      simTime = (simTime + rawDt * lastScale) % LOOP_SECONDS;
      if (lockedLevel !== null) {
        const winStart = LEVEL_TIME_WINDOWS[lockedLevel] - 1.5;
        const winEnd = winStart + 6.5;
        if (simTime < winStart || simTime > winEnd) {
          simTime = winStart;
        }
      }
    }

    const res = stepAndRender(simTime, isPaused ? 0 : rawDt * lastScale);
    lastScale = res.timeScale;
  };
  tick();

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    delete window.__renderFrame;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    audio.dispose();
    assets.dispose();
    envRT.dispose();
    textures?.dispose();
    starGeo.dispose();
    (starPoints.material as THREE.Material).dispose();
    streetscape.dispose();
    city.dispose();
    pursuit.dispose();
    composer.dispose();
    controls.dispose();
    renderer.dispose();
  };
  window.addEventListener('beforeunload', cleanup);
}

bootstrap();
