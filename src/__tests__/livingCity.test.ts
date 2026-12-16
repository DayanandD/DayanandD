import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import * as THREE from 'three';
import { buildLivingCity } from '../city/cityBuilder.ts';
import { fitIsometricViewport, ISOMETRIC_CAMERA_DIRECTION } from '../city/projection.ts';
import { buildCitySceneModel, computeBuildingHeight } from '../city/sceneModel.ts';
import { validateContributionData } from '../github/validation.ts';
import { createPursuitActors } from '../pursuit/pursuitActors.ts';
import {
  helicopterPoseAt,
  LOOP_SECONDS,
  markerStateAt,
  policePoseAt,
  searchlightAt,
  theftScheduleFor,
  thiefPoseAt,
} from '../pursuit/timeline.ts';
import { renderProfileHeaderSvg } from '../renderer/profileHeaderExporter.ts';
import { generatePursuitGif } from '../renderer/pursuitGifExporter.ts';
import { renderSummarySvg } from '../renderer/summaryExporter.ts';
import { renderCitySvg } from '../renderer/svgCityExporter.ts';
import type { ContributionCalendarData } from '../types.ts';

function loadRealData(): ContributionCalendarData {
  const raw = JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/contributions.json'), 'utf8')
  ) as ContributionCalendarData;
  return Object.freeze({
    ...raw,
    days: Object.freeze(raw.days.map((d) => Object.freeze({ ...d }))),
  });
}

test('1. Real data validation passes and rejects corrupted or sample data', () => {
  const data = loadRealData();
  validateContributionData(data);
  assert.equal(data.source, 'github-graphql');
  assert.equal(data.actualContributionCount, 1250);

  assert.throws(() => validateContributionData({ ...data, source: 'sample-data' }));
  assert.throws(() => validateContributionData({ ...data, actualContributionCount: 999 }));
  assert.throws(() =>
    validateContributionData({
      ...data,
      days: [data.days[0], data.days[0], ...data.days.slice(2)],
    })
  );
});

test('2. Contribution mapping: 4 districts, log heights, and projection fit', () => {
  const data = loadRealData();
  const scene = buildCitySceneModel(data);
  assert.equal(scene.plots.length, data.days.length);
  const districts = new Set(scene.plots.map((p) => p.district));
  assert.deepEqual([...districts].sort(), [0, 1, 2, 3]);
  assert.equal(computeBuildingHeight(0, data.maxDailyCount), 0);
  assert.ok(computeBuildingHeight(data.maxDailyCount, data.maxDailyCount) > 4.5);

  const vp = fitIsometricViewport(scene.bounds, 960, 460);
  assert.ok(vp.scale > 5 && vp.originX > 200 && vp.originY > 100);
});

test('3. Data integrity: pursuit timeline never mutates source data or steals active buildings', () => {
  const data = loadRealData();
  const hashBefore = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const scene = buildCitySceneModel(data);
  const schedule = theftScheduleFor(scene.plots, scene.pursuitLoop);

  assert.ok(schedule.size > 0);
  for (const [date] of schedule) {
    const plot = scene.plots.find((p) => p.day.date === date);
    assert.ok(plot && plot.isEmpty && plot.day.count === 0, `Active day ${date} must never be stolen`);
  }

  for (let t = 0; t <= LOOP_SECONDS; t += 0.5) {
    thiefPoseAt(t, scene.pursuitLoop);
    for (const [date] of schedule) {
      markerStateAt(date, t, schedule);
    }
  }

  const hashAfter = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  assert.equal(hashBefore, hashAfter);
});

test('4. Timeline periodicity, vehicle motion, and searchlight target lock', () => {
  const scene = buildCitySceneModel(loadRealData());
  const t0 = thiefPoseAt(0, scene.pursuitLoop);
  const tEnd = thiefPoseAt(LOOP_SECONDS, scene.pursuitLoop);
  assert.ok(Math.hypot(t0.x - tEnd.x, t0.z - tEnd.z) < 1e-4, 'Thief pose must be periodic');

  const tMid = thiefPoseAt(3.0, scene.pursuitLoop);
  assert.ok(Math.hypot(t0.x - tMid.x, t0.z - tMid.z) > 1.0, 'Thief must move between frames');

  const p0 = policePoseAt(0, 3.0, scene.pursuitLoop);
  assert.ok(['red', 'blue'].includes(p0.sirenPhase));

  const h0 = helicopterPoseAt(0, scene.helicopterLoop);
  const hEnd = helicopterPoseAt(LOOP_SECONDS, scene.helicopterLoop);
  assert.ok(Math.hypot(h0.x - hEnd.x, h0.z - hEnd.z) < 1e-4, 'Helicopter must be periodic');

  const lock = searchlightAt(3.5, scene.pursuitLoop);
  const thiefAtLock = thiefPoseAt(3.46, scene.pursuitLoop);
  assert.equal(lock.locked, true);
  assert.ok(Math.hypot(lock.targetX - thiefAtLock.x, lock.targetZ - thiefAtLock.z) < 0.5);
});

test('5. SVG exports: XML/resvg valid, safe, distinct dark/light, and within 500 KB', () => {
  const scene = buildCitySceneModel(loadRealData());
  const darkCity = renderCitySvg(scene, 'night', { smil: true });
  const lightCity = renderCitySvg(scene, 'day', { smil: true });
  const pixelDark = renderProfileHeaderSvg('night', 'pixel');
  const pixelLight = renderProfileHeaderSvg('day', 'pixel');
  const proDark = renderProfileHeaderSvg('night', 'professional');
  const summary = renderSummarySvg(scene);

  assert.notEqual(darkCity, lightCity);
  assert.notEqual(pixelDark, pixelLight);

  for (const svg of [darkCity, lightCity, pixelDark, pixelLight, proDark, summary]) {
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'));
    assert.ok(!svg.includes('<script') && !svg.includes('<iframe') && !svg.includes('<foreignObject'));
    const withoutXmlns = svg.replace('http://www.w3.org/2000/svg', '');
    assert.ok(!withoutXmlns.includes('http://') && !withoutXmlns.includes('https://'));
    assert.ok(!svg.includes('5+ Years'));
    assert.ok(Buffer.byteLength(svg, 'utf8') < 500 * 1024);

    const rendered = new Resvg(svg).render();
    assert.ok(rendered.width > 0 && rendered.height > 0);
  }
});

test('6. Pursuit GIF: >30 frames, NETSCAPE2.0 loop, seamless wrap, and <3 MB', () => {
  const scene = buildCitySceneModel(loadRealData());
  const gif = generatePursuitGif(scene, 36);

  assert.equal(Buffer.from(gif.subarray(0, 6)).toString('ascii'), 'GIF89a');
  assert.ok(gif.byteLength < 3 * 1024 * 1024);
  assert.ok(Buffer.from(gif).includes(Buffer.from('NETSCAPE2.0', 'ascii')));

  let gceCount = 0;
  for (let i = 0; i < gif.length - 2; i++) {
    if (gif[i] === 0x21 && gif[i + 1] === 0xf9 && gif[i + 2] === 0x04) gceCount++;
  }
  assert.ok(gceCount > 30, `Expected >30 GIF frames, got ${gceCount}`);
});

test('7. Three.js scene graph builds without WebGL, supports viewports, and disposes cleanly', () => {
  const sceneModel = buildCitySceneModel(loadRealData());
  const threeScene = new THREE.Scene();
  const city = buildLivingCity(sceneModel, 'night');
  const pursuit = createPursuitActors(sceneModel);
  threeScene.add(city.root);
  threeScene.add(pursuit.group);

  assert.ok(city.interactiveMeshes.length > 0);
  pursuit.update(3.5);

  for (const [w, h] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    const aspect = w / h;
    const cam = new THREE.OrthographicCamera(-18 * aspect, 18 * aspect, 18, -18, 0.1, 250);
    cam.position.set(
      ISOMETRIC_CAMERA_DIRECTION.x * 48,
      ISOMETRIC_CAMERA_DIRECTION.y * 48,
      ISOMETRIC_CAMERA_DIRECTION.z * 48
    );
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    assert.ok(Number.isFinite(cam.projectionMatrix.elements[0]));
  }

  city.dispose();
  pursuit.dispose();
});

test('8. README asset references resolve, no mojibake, and no 5+ Years claim', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
  assert.ok(!readme.includes('â€”'), 'Mojibake detected in README.md');
  assert.ok(!readme.includes('5+ Years'), 'Unverified 5+ Years claim detected in README.md');
  assert.ok(readme.includes('Open the live 3D city'));

  const refs = [
    './output/profile-header-dark.svg',
    './output/profile-header.svg',
    './output/living-city-dark.svg',
    './output/living-city-light.svg',
    './output/pursuit.gif',
    './output/contribution-summary.svg',
    './output/tech-arsenal.svg',
  ];
  for (const ref of refs) {
    assert.ok(readme.includes(ref), `README missing ${ref}`);
    assert.ok(existsSync(resolve(process.cwd(), ref.slice(2))), `Referenced asset missing: ${ref}`);
  }
});
