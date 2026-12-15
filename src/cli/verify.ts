import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildCitySceneModel, computeBuildingHeight } from '../city/sceneModel.ts';
import { generateSampleContributionData } from '../github/sampleData.ts';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`QA Assertion Failed: ${message}`);
  }
}

function runChecks(): void {
  const data = generateSampleContributionData('DayanandD');
  const scene = buildCitySceneModel(data);

  const sum = data.days.reduce((acc, d) => acc + d.count, 0);
  assert(sum === data.actualContributionCount, `Total mismatch: ${sum} !== ${data.actualContributionCount}`);
  assert(scene.emptyContributionDays.length === data.emptyContributionDaysCount, 'Empty day count mismatch');
  assert(computeBuildingHeight(0, data.maxDailyCount) === 0, 'Zero-contribution day must have height 0');

  const svgFiles = [
    'output/profile-header.svg',
    'output/profile-header-dark.svg',
    'output/living-city.svg',
    'output/living-city-dark.svg',
    'output/living-city-light.svg',
    'output/contribution-summary.svg',
    'output/tech-arsenal.svg',
  ];
  for (const rel of svgFiles) {
    const p = resolve(process.cwd(), rel);
    assert(existsSync(p), `Missing ${rel}`);
    const size = statSync(p).size;
    assert(size < 500 * 1024, `${rel} exceeds 500 KB budget (${size} bytes)`);
    const content = readFileSync(p, 'utf8');
    assert(content.startsWith('<svg ') && content.includes('</svg>'), `Invalid SVG structure in ${rel}`);
  }

  const gifPath = resolve(process.cwd(), 'output/hungry-fish.gif');
  assert(existsSync(gifPath), 'Missing output/hungry-fish.gif');
  const gifSize = statSync(gifPath).size;
  assert(gifSize > 10000 && gifSize < 2 * 1024 * 1024, `hungry-fish.gif out of budget (${gifSize} bytes)`);
  const gifHeader = readFileSync(gifPath).subarray(0, 6).toString('ascii');
  assert(gifHeader === 'GIF89a' || gifHeader === 'GIF87a', `Invalid GIF header: ${gifHeader}`);

  console.log('ALL QA CHECKS PASSED:', {
    days: data.days.length,
    totalWeeks: scene.totalWeeks,
    actualContributionCount: data.actualContributionCount,
    emptyContributionDaysCount: data.emptyContributionDaysCount,
    svgAssets: svgFiles.length,
    gifSizeBytes: gifSize,
    gifHeader,
  });
}

runChecks();
