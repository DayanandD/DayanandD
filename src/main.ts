import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLivingCity } from './city/cityBuilder.ts';
import { ISOMETRIC_CAMERA_DIRECTION } from './city/projection.ts';
import { buildCitySceneModel } from './city/sceneModel.ts';
import { CITY_THEMES } from './city/themes.ts';
import { validateContributionData } from './github/validation.ts';
import { createPursuitActors } from './pursuit/pursuitActors.ts';
import { LOOP_SECONDS, theftScheduleFor } from './pursuit/timeline.ts';
import type { ContributionCalendarData, ContributionDay, ThemeMode } from './types.ts';

async function loadRealContributionData(): Promise<ContributionCalendarData> {
  const res = await fetch('./contributions.json');
  if (!res.ok) {
    throw new Error(`Failed to load ./contributions.json (HTTP ${res.status}). Run "npm run generate -- --from-file public/contributions.json" first.`);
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
    const msg = err instanceof Error ? err.message : String(err);
    errorBanner.textContent = msg;
    errorBanner.classList.remove('hidden');
    return;
  }

  const sceneModel = buildCitySceneModel(data);
  const theftSchedule = theftScheduleFor(sceneModel.plots, sceneModel.pursuitLoop);

  const canvas = document.getElementById('city-canvas') as HTMLCanvasElement;
  const tooltipEl = document.getElementById('tooltip') as HTMLDivElement;
  const subtitleEl = document.getElementById('profile-subtitle') as HTMLParagraphElement;
  const statTotalEl = document.getElementById('stat-total') as HTMLElement;
  const statStreakEl = document.getElementById('stat-streak') as HTMLElement;
  const statEmptyEl = document.getElementById('stat-empty') as HTMLElement;
  const lockBadgeEl = document.getElementById('lock-badge') as HTMLElement;
  const heatFillEl = document.getElementById('heat-fill') as HTMLElement;
  const btnTheme = document.getElementById('btn-theme') as HTMLButtonElement;
  const btnResetCam = document.getElementById('btn-reset-cam') as HTMLButtonElement;
  const btnReadmePreview = document.getElementById('btn-readme-preview') as HTMLButtonElement;
  const readmeModal = document.getElementById('readme-modal') as HTMLDivElement;
  const modalBackdrop = document.getElementById('modal-backdrop') as HTMLDivElement;
  const btnCloseModal = document.getElementById('btn-close-modal') as HTMLButtonElement;
  const btnGhTheme = document.getElementById('btn-gh-theme') as HTMLButtonElement;
  const readmeBody = document.getElementById('readme-preview-body') as HTMLDivElement;
  const previewCityImg = document.getElementById('preview-city-img') as HTMLImageElement;
  const previewHeaderImg = document.getElementById('preview-header-img') as HTMLImageElement | null;

  subtitleEl.textContent = `@${data.username} · ${data.source} · ${data.days.length} days · ${sceneModel.totalWeeks}w`;
  statTotalEl.textContent = data.actualContributionCount.toLocaleString();
  statStreakEl.textContent = `${data.currentStreak}d`;
  statEmptyEl.textContent = `${data.emptyContributionDaysCount} days`;

  let currentTheme: ThemeMode = 'night';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const initialPalette = CITY_THEMES[currentTheme];
  scene.background = new THREE.Color(initialPalette.background);
  scene.fog = new THREE.FogExp2(initialPalette.fogColor, 0.008);

  // True isometric orthographic camera on (1, 1, 1) diagonal
  const frustumHalfH = 18;
  const aspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.OrthographicCamera(
    -frustumHalfH * aspect,
    frustumHalfH * aspect,
    frustumHalfH,
    -frustumHalfH,
    0.1,
    250
  );
  const camDist = 48;
  camera.position.set(
    ISOMETRIC_CAMERA_DIRECTION.x * camDist,
    ISOMETRIC_CAMERA_DIRECTION.y * camDist,
    ISOMETRIC_CAMERA_DIRECTION.z * camDist
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minZoom = 0.45;
  controls.maxZoom = 3.2;
  controls.target.set(0, 1.0, 0);

  const ambientLight = new THREE.AmbientLight(initialPalette.ambientColor, initialPalette.ambientIntensity);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(initialPalette.hemiSky, initialPalette.hemiGround, 0.75);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(initialPalette.sunColor, initialPalette.sunIntensity);
  sunLight.position.set(26, 44, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 130;
  sunLight.shadow.camera.left = -35;
  sunLight.shadow.camera.right = 35;
  sunLight.shadow.camera.top = 35;
  sunLight.shadow.camera.bottom = -35;
  scene.add(sunLight);

  const city = buildLivingCity(sceneModel, currentTheme);
  scene.add(city.root);

  const pursuit = createPursuitActors(sceneModel);
  scene.add(pursuit.group);

  const setTheme = (mode: ThemeMode) => {
    currentTheme = mode;
    document.body.setAttribute('data-theme', mode);
    const p = CITY_THEMES[mode];
    scene.background = new THREE.Color(p.background);
    scene.fog = new THREE.FogExp2(p.fogColor, 0.008);
    ambientLight.color.set(p.ambientColor);
    ambientLight.intensity = p.ambientIntensity;
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    city.applyTheme(mode);
    btnTheme.textContent = mode === 'night' ? 'Day Mode' : 'Night Mode';
  };

  btnTheme.addEventListener('click', () => {
    setTheme(currentTheme === 'night' ? 'day' : 'night');
  });

  btnResetCam.addEventListener('click', () => {
    camera.position.set(
      ISOMETRIC_CAMERA_DIRECTION.x * camDist,
      ISOMETRIC_CAMERA_DIRECTION.y * camDist,
      ISOMETRIC_CAMERA_DIRECTION.z * camDist
    );
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.target.set(0, 1.0, 0);
    controls.update();
  });

  const openModal = () => readmeModal.classList.remove('hidden');
  const closeModal = () => readmeModal.classList.add('hidden');
  btnReadmePreview.addEventListener('click', openModal);
  btnCloseModal.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', closeModal);

  btnGhTheme.addEventListener('click', () => {
    const isDark = readmeBody.getAttribute('data-gh-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    readmeBody.setAttribute('data-gh-theme', next);
    previewCityImg.src = next === 'dark' ? '/output/living-city-dark.svg' : '/output/living-city-light.svg';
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
      const day = hits[0].object.userData.day as ContributionDay | undefined;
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
    camera.left = -frustumHalfH * a;
    camera.right = frustumHalfH * a;
    camera.top = frustumHalfH;
    camera.bottom = -frustumHalfH;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  const startMs = performance.now();

  const tick = () => {
    rafId = requestAnimationFrame(tick);
    const t = ((performance.now() - startMs) / 1000) % LOOP_SECONDS;

    city.updateEmptyMarkers(t, theftSchedule);
    const searchlight = pursuit.update(t);
    lockBadgeEl.classList.toggle('hidden', !searchlight.locked);
    heatFillEl.style.width = searchlight.locked ? '95%' : '62%';

    controls.update();
    renderer.render(scene, camera);
  };
  tick();

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    city.dispose();
    pursuit.dispose();
    controls.dispose();
    renderer.dispose();
  };
  window.addEventListener('beforeunload', cleanup);
}

bootstrap();
