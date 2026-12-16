import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildCitySceneModel } from '../city/sceneModel.ts';
import { createSampleForTests, fetchGitHubContributions } from '../github/graphql.ts';
import { fetchRepoTelemetry } from '../github/repos.ts';
import { freezeCalendarData } from '../github/sampleData.ts';
import { validateContributionData } from '../github/validation.ts';
import { renderProfileHeaderSvg } from '../renderer/profileHeaderExporter.ts';
import { generatePursuitGif } from '../renderer/pursuitGifExporter.ts';
import { renderSummarySvg } from '../renderer/summaryExporter.ts';
import { renderCitySvg } from '../renderer/svgCityExporter.ts';
import { renderTechArsenalSvg } from '../renderer/techArsenalExporter.ts';
import type { ContributionCalendarData, HeaderStyle, RepoTelemetrySummary } from '../types.ts';

function parseArgs(argv: string[]) {
  let fromFile: string | undefined;
  let isSample = false;
  let headerStyle: HeaderStyle = 'pixel';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--sample') isSample = true;
    else if (arg === '--from-file' && argv[i + 1]) fromFile = argv[++i];
    else if (arg === '--header-style' && (argv[i + 1] === 'pixel' || argv[i + 1] === 'professional')) {
      headerStyle = argv[++i] as HeaderStyle;
    }
  }
  return { fromFile, isSample, headerStyle };
}

async function main(): Promise<void> {
  const { fromFile, isSample, headerStyle } = parseArgs(process.argv.slice(2));
  const username = process.env.GITHUB_USERNAME?.trim() || 'DayanandD';
  const token = process.env.GITHUB_TOKEN;
  const publicDir = resolve(process.cwd(), 'public');
  const cachedRepoStatsPath = resolve(publicDir, 'repo-stats.json');

  let data: ContributionCalendarData;
  if (isSample) {
    data = createSampleForTests(username);
  } else if (fromFile) {
    const filePath = resolve(process.cwd(), fromFile);
    if (!existsSync(filePath)) {
      throw new Error(`--from-file path not found: ${filePath}`);
    }
    const raw = JSON.parse(await readFile(filePath, 'utf8')) as ContributionCalendarData;
    data = freezeCalendarData({ ...raw, days: [...raw.days] });
  } else {
    if (!token?.trim()) {
      throw new Error('GITHUB_TOKEN is required for production generation. Use --from-file public/contributions.json for offline mode.');
    }
    data = await fetchGitHubContributions(username, token);
  }

  validateContributionData(data, { allowSampleSource: isSample });

  let repoTelemetry: RepoTelemetrySummary | undefined;
  try {
    repoTelemetry = await fetchRepoTelemetry(username, token);
    if (!isSample) {
      await mkdir(publicDir, { recursive: true });
      await writeFile(cachedRepoStatsPath, JSON.stringify(repoTelemetry, null, 2), 'utf8');
    }
  } catch (err) {
    if (existsSync(cachedRepoStatsPath)) {
      repoTelemetry = JSON.parse(await readFile(cachedRepoStatsPath, 'utf8')) as RepoTelemetrySummary;
    } else if (!isSample) {
      throw err;
    }
  }

  const sceneModel = buildCitySceneModel(data);
  const targetDir = resolve(process.cwd(), isSample ? 'output-sample' : 'output');
  const stagingDir = resolve(process.cwd(), isSample ? 'output-sample/.staging' : 'output/.staging');

  await rm(stagingDir, { recursive: true, force: true });
  await mkdir(stagingDir, { recursive: true });

  const headerLight = renderProfileHeaderSvg('day', headerStyle);
  const headerDark = renderProfileHeaderSvg('night', headerStyle);
  const cityStatic = renderCitySvg(sceneModel, 'night', { smil: false, timeSec: 3.2 });
  const cityDark = renderCitySvg(sceneModel, 'night', { smil: true });
  const cityLight = renderCitySvg(sceneModel, 'day', { smil: true });
  const summarySvg = renderSummarySvg(sceneModel, repoTelemetry);
  const techArsenalSvg = renderTechArsenalSvg(repoTelemetry);
  const pursuitGif = generatePursuitGif(sceneModel, 36);

  await Promise.all([
    writeFile(resolve(stagingDir, 'profile-header.svg'), headerLight, 'utf8'),
    writeFile(resolve(stagingDir, 'profile-header-dark.svg'), headerDark, 'utf8'),
    writeFile(resolve(stagingDir, 'living-city.svg'), cityStatic, 'utf8'),
    writeFile(resolve(stagingDir, 'living-city-dark.svg'), cityDark, 'utf8'),
    writeFile(resolve(stagingDir, 'living-city-light.svg'), cityLight, 'utf8'),
    writeFile(resolve(stagingDir, 'pursuit.gif'), pursuitGif),
    writeFile(resolve(stagingDir, 'contribution-summary.svg'), summarySvg, 'utf8'),
    writeFile(resolve(stagingDir, 'tech-arsenal.svg'), techArsenalSvg, 'utf8'),
  ]);

  // Atomic swap from staging into targetDir
  await mkdir(targetDir, { recursive: true });
  await cp(stagingDir, targetDir, { recursive: true, force: true });
  await rm(stagingDir, { recursive: true, force: true });

  if (!isSample) {
    await mkdir(publicDir, { recursive: true });
    await writeFile(resolve(publicDir, 'contributions.json'), JSON.stringify(data, null, 2), 'utf8');
  }

  console.log(`[generate] Wrote validated Midnight Pursuit assets to ${targetDir} (${data.actualContributionCount} contributions, source=${data.source}).`);
}

main().catch((err) => {
  console.error('[generate] Fatal error (previous output preserved):', err);
  process.exitCode = 1;
});
