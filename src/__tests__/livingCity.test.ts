import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { buildCitySceneModel, computeBuildingHeight } from '../city/sceneModel.ts';
import { HungryFishController } from '../fish/fishController.ts';
import { mapGraphQLLevel, normalizeGraphQLCalendar } from '../github/graphql.ts';
import { generateSampleContributionData } from '../github/sampleData.ts';
import { generateFishGif } from '../renderer/gifFishExporter.ts';
import { renderSummarySvg } from '../renderer/summaryExporter.ts';
import { renderCitySvg } from '../renderer/svgCityExporter.ts';

test('1. Contribution mapping preserves immutability and actualContributionCount', () => {
  const calendar = normalizeGraphQLCalendar('DayanandD', {
    totalContributions: 15,
    weeks: [
      {
        contributionDays: [
          { date: '2024-02-28', contributionCount: 5, contributionLevel: 'SECOND_QUARTILE', weekday: 3 },
          { date: '2024-02-29', contributionCount: 10, contributionLevel: 'FOURTH_QUARTILE', weekday: 4 },
          { date: '2024-03-01', contributionCount: 0, contributionLevel: 'NONE', weekday: 5 },
        ],
      },
    ],
  });

  assert.equal(calendar.actualContributionCount, 15);
  assert.equal(calendar.emptyContributionDaysCount, 1);
  assert.equal(calendar.activeDays, 2);
  assert.equal(Object.isFrozen(calendar), true);
  assert.equal(Object.isFrozen(calendar.days), true);
  assert.equal(Object.isFrozen(calendar.days[0]), true);
  assert.equal(mapGraphQLLevel('THIRD_QUARTILE'), 3);
  assert.equal(mapGraphQLLevel('NONE'), 0);
});

test('2. Building height calculation is zero for empty days and scales monotonically', () => {
  assert.equal(computeBuildingHeight(0, 20), 0);
  const h1 = computeBuildingHeight(1, 20);
  const h10 = computeBuildingHeight(10, 20);
  const h20 = computeBuildingHeight(20, 20);
  assert.ok(h1 > 0);
  assert.ok(h10 > h1);
  assert.ok(h20 > h10);
});

test('3. Empty-day detection supports 53-week calendars and leap years (2024-02-29)', () => {
  const leapSample = generateSampleContributionData('DayanandD', '2024-12-31');
  assert.equal(leapSample.totalWeeks, 53);
  assert.ok(leapSample.days.some((d) => d.date === '2024-02-29'), 'Leap day 2024-02-29 must be present');

  const scene = buildCitySceneModel(leapSample);
  assert.equal(scene.totalWeeks, 53);
  assert.equal(scene.emptyContributionDays.length, leapSample.emptyContributionDaysCount);
  assert.ok(scene.emptyContributionDays.every((p) => p.isEmpty && p.day.count === 0));
});

test('4. Fish target selection only includes zero-contribution days in deterministic order', () => {
  const data = generateSampleContributionData('DayanandD', '2026-12-15');
  const sceneA = buildCitySceneModel(data);
  const sceneB = buildCitySceneModel(data);

  assert.ok(sceneA.fishRoute.length > 0);
  assert.ok(sceneA.fishRoute.every((p) => p.day.count === 0 && p.isEmpty));
  assert.deepEqual(
    sceneA.fishRoute.map((p) => p.day.date),
    sceneB.fishRoute.map((p) => p.day.date)
  );
});

test('5. Fish animation state tracks fishConsumedMarkers without mutating source data', () => {
  const data = generateSampleContributionData('DayanandD', '2026-12-15');
  const originalTotal = data.actualContributionCount;
  const originalEmptyCount = data.emptyContributionDaysCount;
  const scene = buildCitySceneModel(data);

  const fish = new HungryFishController(scene.fishRoute);
  assert.equal(fish.getConsumedMarkers().size, 0);

  // Advance simulation enough steps to reach and consume at least one empty plot
  for (let i = 0; i < 60; i++) {
    fish.update(0.05, i * 0.05);
  }

  assert.ok(fish.getConsumedMarkers().size >= 1, 'Fish should consume at least one empty-day marker');
  for (const consumedDate of fish.getConsumedMarkers()) {
    const day = data.days.find((d) => d.date === consumedDate);
    assert.ok(day && day.count === 0, `Consumed date ${consumedDate} must have 0 contributions`);
  }

  // Source data remains completely unchanged
  assert.equal(data.actualContributionCount, originalTotal);
  assert.equal(data.emptyContributionDaysCount, originalEmptyCount);
});

test('6. SVG generation is deterministic, GitHub-safe, and under 500 KB budget', () => {
  const data = generateSampleContributionData('DayanandD', '2026-12-15');
  const scene = buildCitySceneModel(data);

  const light1 = renderCitySvg(scene, 'day');
  const light2 = renderCitySvg(scene, 'day');
  const dark1 = renderCitySvg(scene, 'night');
  const summary1 = renderSummarySvg(scene);
  const summary2 = renderSummarySvg(scene);

  assert.equal(light1, light2, 'city.svg must be byte-for-byte deterministic');
  assert.equal(summary1, summary2, 'contribution-summary.svg must be byte-for-byte deterministic');

  for (const svg of [light1, dark1, summary1]) {
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'));
    assert.ok(!svg.includes('<script'), 'SVG must not contain <script>');
    assert.ok(!svg.includes('<foreignObject'), 'SVG must not contain <foreignObject>');
    assert.ok(Buffer.byteLength(svg, 'utf8') < 500 * 1024, 'SVG must be under 500 KB');
  }
});

test('7. GIF generation is deterministic, valid GIF89a, and under 2 MB budget', () => {
  const data = generateSampleContributionData('DayanandD', '2026-12-15');
  const scene = buildCitySceneModel(data);

  const gif1 = generateFishGif(scene, 10);
  const gif2 = generateFishGif(scene, 10);

  assert.deepEqual(gif1, gif2, 'fish.gif must be byte-for-byte deterministic');
  const header = Buffer.from(gif1.subarray(0, 6)).toString('ascii');
  assert.equal(header, 'GIF89a');
  assert.ok(gif1.byteLength < 2 * 1024 * 1024, 'GIF must be under 2 MB');
});

test('8. README asset references are valid and GitHub-compatible', () => {
  const readmePath = resolve(process.cwd(), 'README.md');
  assert.ok(existsSync(readmePath), 'README.md must exist');
  const readme = readFileSync(readmePath, 'utf8');

  const refs = [
    './output/profile-header-dark.svg',
    './output/profile-header.svg',
    './output/living-city-dark.svg',
    './output/living-city-light.svg',
    './output/hungry-fish.gif',
    './output/contribution-summary.svg',
    './output/tech-arsenal.svg',
  ];
  for (const ref of refs) {
    assert.ok(readme.includes(ref), `README.md missing reference ${ref}`);
  }
  assert.ok(!readme.includes('<script'), 'README.md must not contain <script>');
  assert.ok(!readme.includes('<iframe'), 'README.md must not contain <iframe>');
});
