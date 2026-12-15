import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildLivingCity } from './city/cityBuilder.ts';
import { buildCitySceneModel } from './city/sceneModel.ts';
import { CITY_THEMES } from './city/themes.ts';
import { HungryFishController } from './fish/fishController.ts';
import { freezeCalendarData, generateSampleContributionData } from './github/sampleData.ts';
import type { ContributionCalendarData, ContributionDay, ThemeMode } from './types.ts';

async function loadData(): Promise<ContributionCalendarData> {
  try {
    const res = await fetch('/contributions.json');
    if (res.ok) {
      const raw = (await res.json()) as ContributionCalendarData;
      return freezeCalendarData({
        ...raw,
        days: [...raw.days],
      });
    }
  } catch {
    // Fall back to deterministic sample data
  }
  return generateSampleContributionData('DayanandD');
}

async function bootstrap(): Promise<void> {
  const data = await loadData();
  const sceneModel = buildCitySceneModel(data);

  const canvas = document.getElementById('city-canvas') as HTMLCanvasElement;
  const tooltipEl = document.getElementById('tooltip') as HTMLDivElement;
  const subtitleEl = document.getElementById('profile-subtitle') as HTMLParagraphElement;
  const statTotalEl = document.getElementById('stat-total') as HTMLElement;
  const statStreakEl = document.getElementById('stat-streak') as HTMLElement;
  const statFishEl = document.getElementById('stat-fish') as HTMLElement;
  const statFishDateEl = document.getElementById('stat-fish-date') as HTMLElement;
  const btnTheme = document.getElementById('btn-theme') as HTMLButtonElement;
  const btnReplayCity = document.getElementById('btn-replay-city') as HTMLButtonElement;
  const btnResetFish = document.getElementById('btn-reset-fish') as HTMLButtonElement;
  const btnReadmePreview = document.getElementById('btn-readme-preview') as HTMLButtonElement;
  const readmeModal = document.getElementById('readme-modal') as HTMLDivElement;
  const modalBackdrop = document.getElementById('modal-backdrop') as HTMLDivElement;
  const btnCloseModal = document.getElementById('btn-close-modal') as HTMLButtonElement;
  const btnGhTheme = document.getElementById('btn-gh-theme') as HTMLButtonElement;
  const readmeBody = document.getElementById('readme-preview-body') as HTMLDivElement;
  const previewCityImg = document.getElementById('preview-city-img') as HTMLImageElement;
  const previewHeaderImg = document.getElementById('preview-header-img') as HTMLImageElement | null;

  subtitleEl.textContent = `@${data.username} · ${data.source} (${data.days.length} days, ${sceneModel.totalWeeks}w)`;
  statTotalEl.textContent = data.actualContributionCount.toLocaleString();
  statStreakEl.textContent = `${data.currentStreak}d`;

  let currentTheme: ThemeMode = 'night';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const initialPalette = CITY_THEMES[currentTheme];
  scene.background = new THREE.Color(initialPalette.background);
  scene.fog = new THREE.FogExp2(initialPalette.fogColor, 0.0085);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(34, 28, 38);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = 14;
  controls.maxDistance = 95;
  controls.target.set(0, 1.2, 0);

  const ambientLight = new THREE.AmbientLight(initialPalette.ambientColor, initialPalette.ambientIntensity);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(initialPalette.hemiSky, initialPalette.hemiGround, 0.7);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(initialPalette.sunColor, initialPalette.sunIntensity);
  sunLight.position.set(28, 42, 24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 130;
  sunLight.shadow.camera.left = -45;
  sunLight.shadow.camera.right = 45;
  sunLight.shadow.camera.top = 25;
  sunLight.shadow.camera.bottom = -25;
  scene.add(sunLight);

  const city = buildLivingCity(sceneModel, currentTheme);
  scene.add(city.root);

  const fish = new HungryFishController(sceneModel.fishRoute, (progress) => {
    statFishEl.textContent = `${progress.eatenCount} / ${progress.totalEmptyDays}`;
    statFishDateEl.textContent = progress.completed
      ? 'All Eaten!'
      : progress.currentDate ?? '—';
  });
  scene.add(fish.rig.root);
  scene.add(fish.effects.group);

  const setTheme = (mode: ThemeMode) => {
    currentTheme = mode;
    document.body.setAttribute('data-theme', mode);
    const p = CITY_THEMES[mode];
    scene.background = new THREE.Color(p.background);
    scene.fog = new THREE.FogExp2(p.fogColor, 0.0085);
    ambientLight.color.set(p.ambientColor);
    ambientLight.intensity = p.ambientIntensity;
    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    city.applyTheme(mode);
    btnTheme.textContent = mode === 'night' ? '☀️ Day Mode' : '🌙 Night Mode';
  };

  btnTheme.addEventListener('click', () => {
    setTheme(currentTheme === 'night' ? 'day' : 'night');
  });

  let buildStartTime = performance.now() / 1000;
  let buildComplete = false;

  btnReplayCity.addEventListener('click', () => {
    buildStartTime = performance.now() / 1000;
    buildComplete = false;
  });

  btnResetFish.addEventListener('click', () => {
    fish.reset();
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

  window.addEventListener('pointermove', (event) => {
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
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let lastTime = performance.now() / 1000;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - lastTime);
    lastTime = now;

    if (!buildComplete) {
      buildComplete = city.updateBuildAnimation(now - buildStartTime);
    }
    city.updateEnvironment(now, fish.getConsumedMarkers());
    fish.update(dt, now);
    controls.update();
    renderer.render(scene, camera);
  };
  tick();
}

bootstrap();
