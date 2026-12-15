import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildCitySceneModel } from '../city/sceneModel.ts';
import { loadContributionDataWithFallback } from '../github/graphql.ts';
import { generateFishGif } from '../renderer/gifFishExporter.ts';
import { renderProfileHeaderSvg } from '../renderer/profileHeaderExporter.ts';
import { renderSummarySvg } from '../renderer/summaryExporter.ts';
import { renderCitySvg } from '../renderer/svgCityExporter.ts';
import { renderTechArsenalSvg } from '../renderer/techArsenalExporter.ts';

async function main(): Promise<void> {
  const username = process.env.GITHUB_USERNAME?.trim() || 'DayanandD';
  const token = process.env.GITHUB_TOKEN;

  console.log(`[generate] Loading contribution data for @${username}...`);
  const { data, warning } = await loadContributionDataWithFallback(username, token);
  if (warning) {
    console.warn(`[generate] Warning: ${warning}`);
  }

  const sceneModel = buildCitySceneModel(data);
  console.log(
    `[generate] Built CitySceneModel: ${data.days.length} days, ${sceneModel.totalWeeks} weeks, ${data.actualContributionCount} contributions, ${data.emptyContributionDaysCount} empty days (source=${data.source}).`
  );

  const outputDir = resolve(process.cwd(), 'output');
  const publicDir = resolve(process.cwd(), 'public');
  await mkdir(outputDir, { recursive: true });
  await mkdir(publicDir, { recursive: true });

  const headerLight = renderProfileHeaderSvg('day');
  const headerDark = renderProfileHeaderSvg('night');
  const cityDark = renderCitySvg(sceneModel, 'night');
  const cityLight = renderCitySvg(sceneModel, 'day');
  const summarySvg = renderSummarySvg(sceneModel);
  const techArsenalSvg = renderTechArsenalSvg();
  const fishGif = generateFishGif(sceneModel);

  await Promise.all([
    writeFile(resolve(outputDir, 'profile-header.svg'), headerLight, 'utf8'),
    writeFile(resolve(outputDir, 'profile-header-dark.svg'), headerDark, 'utf8'),
    writeFile(resolve(outputDir, 'living-city.svg'), cityDark, 'utf8'),
    writeFile(resolve(outputDir, 'living-city-dark.svg'), cityDark, 'utf8'),
    writeFile(resolve(outputDir, 'living-city-light.svg'), cityLight, 'utf8'),
    writeFile(resolve(outputDir, 'hungry-fish.gif'), fishGif),
    writeFile(resolve(outputDir, 'contribution-summary.svg'), summarySvg, 'utf8'),
    writeFile(resolve(outputDir, 'tech-arsenal.svg'), techArsenalSvg, 'utf8'),
    writeFile(resolve(publicDir, 'contributions.json'), JSON.stringify(data, null, 2), 'utf8'),
  ]);

  console.log('[generate] Successfully wrote all 8 output/ assets.');
}

main().catch((err) => {
  console.error('[generate] Fatal error:', err);
  process.exitCode = 1;
});
