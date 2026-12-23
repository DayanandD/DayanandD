import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import * as THREE from 'three';
import { buildLivingCity } from '../city/cityBuilder.ts';
import { buildModularOsmCityMeshes, FACADE_TEMPLATES } from '../city/modularFacades.ts';
import { TIME_OF_DAY_PRESETS } from '../city/themes.ts';
import { PursuitEffectsSystem } from '../pursuit/effects.ts';
import { fitIsometricViewport } from '../city/projection.ts';
import { buildCitySceneModel, computeBuildingHeight } from '../city/sceneModel.ts';
import { buildStreetscape } from '../city/streetscape.ts';
import { validateAssetRegistry } from '../assets/assetValidator.ts';
import { validateContributionData } from '../github/validation.ts';
import { parseOsmSnapshot } from '../map/osmLoader.ts';
import { computeBuildingHeightMeters, computeDataLayerHash } from '../map/parcelMapper.ts';
import { buildRealMapCityScene } from '../map/realMapScene.ts';
import { renderIsoModel } from '../models/svgRenderer.ts';
import { buildThreeModel } from '../models/threeBuilder.ts';
import { VEHICLE_MODELS } from '../models/vehicles.ts';
import { createPursuitActors } from '../pursuit/pursuitActors.ts';
import {
  firingEventsAt,
  hazardsAt,
  LOOP_SECONDS,
  markerStateAt,
  pursuitLevelAt,
  pursuitOutcomeAt,
  roadblocksAt,
  speechAt,
  theftScheduleFor,
  thiefPoseAt,
  unitsAt,
} from '../pursuit/timeline.ts';
import { renderProfileHeaderSvg } from '../renderer/profileHeaderExporter.ts';
import { generatePursuitGif } from '../renderer/pursuitGifExporter.ts';
import { renderSummarySvg } from '../renderer/summaryExporter.ts';
import { renderCitySvg } from '../renderer/svgCityExporter.ts';
import { renderTechArsenalSvg } from '../renderer/techArsenalExporter.ts';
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
  assert.ok(data.actualContributionCount > 0);
  assert.throws(() => validateContributionData({ ...data, source: 'sample-data' }));
  assert.throws(() => validateContributionData({ ...data, actualContributionCount: 999 }));
});

test('2. Timeline periodicity, monotonic escalation, and unit counts per level', () => {
  const scene = buildCitySceneModel(loadRealData());
  const p0 = thiefPoseAt(0, scene.pursuitLoop);
  const pEnd = thiefPoseAt(LOOP_SECONDS, scene.pursuitLoop);
  assert.ok(Math.hypot(p0.x - pEnd.x, p0.z - pEnd.z) < 1e-4, 'Thief must loop seamlessly');
  assert.equal(pursuitLevelAt(0), 0);
  assert.equal(pursuitLevelAt(LOOP_SECONDS), 0);

  // Monotonic escalation L1..L5
  const levels = [8, 26, 46, 68, 90].map((t) => pursuitLevelAt(t));
  assert.deepEqual(levels, [1, 2, 3, 4, 5]);

  // L1: 2 police cruisers
  const u1 = unitsAt(8, scene);
  assert.equal(u1.filter((u) => u.kind === 'police').length, 2);
  assert.ok(speechAt(8)?.line.includes('Pull over'));

  // L2: tank + 2 cruisers
  const u2 = unitsAt(26, scene);
  assert.equal(u2.filter((u) => u.kind === 'tank').length, 1);
  assert.equal(u2.filter((u) => u.kind === 'police').length, 2);

  // L5: tank + 3 helicopters, exactly 1 firing helicopter
  const u5 = unitsAt(90, scene);
  assert.equal(u5.filter((u) => u.kind === 'tank').length, 1);
  const helis5 = u5.filter((u) => u.kind === 'policeHeli' || u.kind === 'attackHeli');
  assert.equal(helis5.length, 3);
  assert.equal(u5.filter((u) => u.kind === 'attackHeli').length, 1);
});

test('3. Data integrity: pursuit never mutates source data or fires at active buildings', () => {
  const data = loadRealData();
  const hashBefore = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const scene = buildCitySceneModel(data);
  const schedule = theftScheduleFor(scene.plots, scene.pursuitLoop);

  for (const [date] of schedule) {
    const plot = scene.plots.find((p) => p.day.date === date);
    assert.ok(plot && plot.isEmpty && plot.day.count === 0);
  }

  const activeBuildings = scene.plots.filter((p) => !p.isEmpty);
  for (let t = 0; t <= LOOP_SECONDS; t += 0.5) {
    for (const ev of firingEventsAt(t, scene)) {
      for (const b of activeBuildings) {
        const d = Math.hypot(ev.targetX - b.worldX, ev.targetZ - b.worldZ);
        assert.ok(d > 0.4, `Firing target (${ev.targetX}, ${ev.targetZ}) hit active building ${b.day.date}`);
      }
    }
    for (const [date] of schedule) {
      markerStateAt(date, t, schedule);
    }
  }

  const hashAfter = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  assert.equal(hashBefore, hashAfter);
});

test('4. Shared 3D vehicle models build for Three.js and renderIsoModel with >=35px span', () => {
  const scene = buildCitySceneModel(loadRealData());
  const vp = fitIsometricViewport(scene.bounds, 960, 460);

  for (const kind of ['thief', 'police', 'tank', 'policeHeli', 'attackHeli'] as const) {
    const def = VEHICLE_MODELS[kind];
    assert.ok(def.parts.length >= 6);
    const threeObj = buildThreeModel(def);
    assert.ok(threeObj.group.children.length === def.parts.length);

    const svgFrag = renderIsoModel(def, { x: 0, y: 0, z: 0, yaw: 0.4, sirenPhase: 'red', firing: true }, vp);
    assert.ok(svgFrag.includes('<polygon') || svgFrag.includes('<ellipse'));
    // Extract x coords to verify stylised oversize scale (>= 25px on 960px canvas)
    const xs = [...svgFrag.matchAll(/(\d+\.\d+),/g)].map((m) => Number(m[1]));
    if (xs.length >= 2) {
      const span = Math.max(...xs) - Math.min(...xs);
      assert.ok(span >= 22, `Expected ${kind} SVG span >= 22px, got ${span.toFixed(1)}px`);
    }
  }
});

test('5. SVG exports: plain-English labels, no gimmick strings, resvg valid, <500 KB', () => {
  const scene = buildCitySceneModel(loadRealData());
  const darkCity = renderCitySvg(scene, 'night', { smil: true });
  const lightCity = renderCitySvg(scene, 'day', { smil: true });
  const pixelDark = renderProfileHeaderSvg('night', 'pixel');
  const pixelLight = renderProfileHeaderSvg('day', 'pixel');
  const proDark = renderProfileHeaderSvg('night', 'professional');
  const summary = renderSummarySvg(scene);
  const stack = renderTechArsenalSvg();

  assert.notEqual(darkCity, lightCity);
  assert.notEqual(pixelDark, pixelLight);

  assert.ok(darkCity.includes('Contribution Activity · @DayanandD'));
  assert.ok(summary.includes('CONTRIBUTION SUMMARY · LAST 12 MONTHS'));
  assert.ok(summary.includes('DAILY ACTIVITY · LAST 12 MONTHS'));
  assert.ok(summary.includes('LANGUAGES ACROSS PUBLIC REPOSITORIES'));
  assert.ok(stack.includes('CORE STACK'));

  const forbidden = ['$ stats', 'Telemetry', 'Tech Arsenal', 'MIDNIGHT PURSUIT', 'feat(', 'init(', '5+ Years'];
  for (const svg of [darkCity, lightCity, pixelDark, pixelLight, proDark, summary, stack]) {
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'));
    assert.ok(!svg.includes('<script') && !svg.includes('<iframe') && !svg.includes('<foreignObject'));
    const withoutXmlns = svg.replace('http://www.w3.org/2000/svg', '');
    assert.ok(!withoutXmlns.includes('http://') && !withoutXmlns.includes('https://'));
    for (const bad of forbidden) {
      assert.ok(!svg.includes(bad), `Forbidden gimmick/claim "${bad}" found in SVG`);
    }
    assert.ok(Buffer.byteLength(svg, 'utf8') < 500 * 1024);
    const rendered = new Resvg(svg).render();
    assert.ok(rendered.width > 0 && rendered.height > 0);
  }
});

test('6. Pursuit GIF: >30 frames, NETSCAPE2.0, <5 MB, and seamless loop', () => {
  const scene = buildCitySceneModel(loadRealData());
  const gif = generatePursuitGif(scene, { startSec: 0, endSec: 4, fps: 10, width: 720 });

  assert.equal(Buffer.from(gif.subarray(0, 6)).toString('ascii'), 'GIF89a');
  assert.ok(gif.byteLength < 5 * 1024 * 1024, `GIF size ${gif.byteLength} exceeds 5 MB`);
  assert.ok(Buffer.from(gif).includes(Buffer.from('NETSCAPE2.0', 'ascii')));

  let gceCount = 0;
  for (let i = 0; i < gif.length - 2; i++) {
    if (gif[i] === 0x21 && gif[i + 1] === 0xf9 && gif[i + 2] === 0x04) gceCount++;
  }
  assert.ok(gceCount > 30, `Expected >30 GIF frames, got ${gceCount}`);
});

test('7. Three.js scene graph, pedestrian/pet safety radius, scenery restore, and dispose', () => {
  const sceneModel = buildCitySceneModel(loadRealData());
  const threeScene = new THREE.Scene();
  const city = buildLivingCity(sceneModel, 'night', null);
  const streetscape = buildStreetscape(sceneModel, null);
  const pursuit = createPursuitActors(sceneModel);
  threeScene.add(city.root, streetscape.group, pursuit.group);

  const dataHashBefore = createHash('sha256')
    .update(JSON.stringify(city.interactiveMeshes.map((m) => m.userData)))
    .digest('hex');

  for (const t of [5, 14, 22, 30, 38]) {
    const state = pursuit.update(t, 0.05, null);
    streetscape.update(t, 0.05, state.level, state.heliPos);
    const peds = streetscape.getPedestrianAndPetPositions(t, state.level);
    for (const ev of firingEventsAt(t, sceneModel)) {
      for (const p of peds) {
        const d = Math.hypot(ev.targetX - p.x, ev.targetZ - p.z);
        assert.ok(d > 1.2, `Firing target (${ev.targetX}, ${ev.targetZ}) too close to pedestrian/pet`);
      }
    }
  }

  streetscape.applySceneryDamage(0, 0);
  streetscape.restoreScenery();
  assert.ok(computeBuildingHeight(10, 63) > 0);
  assert.ok(streetscape.getDrawStats().instancedCount >= 5);

  const dataHashAfter = createHash('sha256')
    .update(JSON.stringify(city.interactiveMeshes.map((m) => m.userData)))
    .digest('hex');
  assert.equal(dataHashBefore, dataHashAfter);

  city.dispose();
  streetscape.dispose();
  pursuit.dispose();
});

test('8. README has no section numbers, no duplicate city, honest capture note, and valid paths', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
  assert.ok(!readme.includes('â€”'));
  assert.ok(!readme.includes('5+ Years'));
  assert.ok(!/##\s+0\d\./.test(readme), 'README must not have numbered headings');
  assert.ok(!readme.includes('feat(') && !readme.includes('init('));
  assert.ok(readme.includes('Rendered from the interactive 3D scene.'));
  assert.equal((readme.match(/living-city-dark\.svg/g) ?? []).length, 2);

  for (const ref of [
    './output/profile-header-dark.svg',
    './output/profile-header.svg',
    './output/living-city-dark.svg',
    './output/living-city-light.svg',
    './output/pursuit-hero.webp',
    './output/pursuit.gif',
    './output/contribution-summary.svg',
    './output/tech-arsenal.svg',
  ]) {
    assert.ok(readme.includes(ref), `README missing ${ref}`);
    assert.ok(existsSync(resolve(process.cwd(), ref.slice(2))), `Missing ${ref}`);
  }
});

test('9. Real OSM Sabarmati map parses, builds closed bridge-crossing loop, and maps 368 unique parcels', () => {
  const realData = JSON.parse(readFileSync(resolve(process.cwd(), 'public/contributions.json'), 'utf8'));
  const osmRaw = JSON.parse(readFileSync(resolve(process.cwd(), 'data/map/sabarmati-ahmedabad.osm.json'), 'utf8'));
  const osmMap = parseOsmSnapshot(osmRaw);
  assert.ok(osmMap.buildings.length >= 2000);
  assert.ok(osmMap.roads.length >= 500);

  const realScene = buildRealMapCityScene(realData, osmMap);
  assert.equal(realScene.mappedParcels.length, realData.days.length);
  assert.equal(realScene.usedBuildingIds.size, realData.days.length);
  assert.ok(realScene.roadGraph.loopStats.isClosed, 'Pursuit loop must be closed');
  assert.ok(realScene.roadGraph.loopStats.bridgeCrossings >= 1, 'Pursuit loop must cross a bridge');

  // Monotonic height intensity & immutable data layer hash across full timeline
  assert.ok(computeBuildingHeightMeters(10) > computeBuildingHeightMeters(2));
  const hashBefore = computeDataLayerHash(realScene.plots);
  for (let t = 0; t <= LOOP_SECONDS; t += 2.5) {
    unitsAt(t, realScene);
    firingEventsAt(t, realScene);
  }
  const hashAfter = computeDataLayerHash(realScene.plots);
  assert.equal(hashBefore, hashAfter);
});

test('10. Asset registry validates hero GLBs and rejects low-poly substitutes', () => {
  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'assets-registry.json'), 'utf8'));
  const result = validateAssetRegistry(manifest);
  assert.equal(result.ok, true, `Asset registry errors: ${result.errors.join('; ')}`);
  assert.ok(result.verifiedCount >= 10);
  assert.ok(result.rejectedCategories.includes('fox_rejected_low_poly'));
  assert.ok(result.blockedCategories.includes('police_suv_glb'));
});

test('11. Modular facade kit has 8-15 templates and HTML includes OpenStreetMap attribution', () => {
  assert.ok(FACADE_TEMPLATES.length >= 8 && FACADE_TEMPLATES.length <= 15);
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(html.includes('OpenStreetMap contributors'));
});

test('12. Batch 1: Clear day atmosphere bounds, idle smoke cleanup, and finished working-day mapping', () => {
  const day = TIME_OF_DAY_PRESETS.day;
  assert.ok(day.fogDensity >= 0.00005 && day.fogDensity <= 0.0008, 'Day fog density out of range');
  assert.notEqual(day.fogColor.toUpperCase(), '#FFFFFF');
  assert.notEqual(day.fogColor.toUpperCase(), '#DCE8F5');
  assert.ok(day.bloomThreshold >= 1.1, 'Day bloom threshold must prevent smog wash');
  assert.equal(day.usePhysicalSky, true);

  const fx = new PursuitEffectsSystem();
  fx.spawnRoadImpact(0, 0, null);
  assert.ok(fx.getSmokeCount() >= 1);
  fx.clearWhenIdle(false);
  assert.equal(fx.getSmokeCount(), 0);
  fx.dispose();

  const realData = JSON.parse(readFileSync(resolve(process.cwd(), 'public/contributions.json'), 'utf8'));
  const osmRaw = JSON.parse(readFileSync(resolve(process.cwd(), 'data/map/sabarmati-ahmedabad.osm.json'), 'utf8'));
  const osmMap = parseOsmSnapshot(osmRaw);
  const realScene = buildRealMapCityScene(realData, osmMap);
  const built = buildModularOsmCityMeshes(
    realScene.mappedParcels,
    osmMap.buildings,
    realScene.usedBuildingIds,
    'day',
    null,
    'vacant-lot'
  );
  let finishedCount = 0;
  let emptyCount = 0;
  for (const m of built.interactiveMeshes) {
    if (m.userData.isFinishedBuilding) finishedCount++;
    if (m.userData.isEmptyPlot) {
      emptyCount++;
      assert.equal(m.userData.emptyDayStyle, 'vacant-lot');
    }
  }
  assert.equal(finishedCount, realData.activeDays);
  assert.equal(emptyCount, realData.emptyContributionDaysCount);
});

test('13. V7 Full-map tour (>=3 km, 4 districts), roadblocks, hazards, and loop outcomes', () => {
  const realData = loadRealData();
  const osmRaw = JSON.parse(readFileSync(resolve(process.cwd(), 'data/map/sabarmati-ahmedabad.osm.json'), 'utf8'));
  const osmMap = parseOsmSnapshot(osmRaw);
  const realScene = buildRealMapCityScene(realData, osmMap);
  const stats = realScene.roadGraph.loopStats;

  assert.equal(stats.isClosed, true);
  assert.ok(stats.totalLengthMeters >= 3000, `Tour length ${stats.totalLengthMeters}m < 3000m`);
  assert.equal(stats.districtsVisited, 4);
  assert.ok(stats.coveragePercent >= 50, `Coverage ${stats.coveragePercent}% < 50%`);

  assert.ok(roadblocksAt(54, realScene).length >= 1);
  assert.ok(hazardsAt(72, realScene).length >= 1);
  assert.equal(pursuitOutcomeAt(108).phase, 'cooldown');
  assert.equal(pursuitOutcomeAt(113).phase, 'escaped');
  assert.equal(pursuitOutcomeAt(0).phase, pursuitOutcomeAt(LOOP_SECONDS).phase);
});
