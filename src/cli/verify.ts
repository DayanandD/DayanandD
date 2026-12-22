import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateContributionData } from '../github/validation.ts';
import type { ContributionCalendarData } from '../types.ts';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`QA Assertion Failed: ${message}`);
  }
}

function runChecks(): void {
  const contribPath = resolve(process.cwd(), 'public/contributions.json');
  assert(existsSync(contribPath), 'Missing public/contributions.json');
  const data = JSON.parse(readFileSync(contribPath, 'utf8')) as ContributionCalendarData;
  validateContributionData(data);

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
    assert(size > 200 && size < 500 * 1024, `${rel} out of budget (${size} bytes)`);
    const content = readFileSync(p, 'utf8');
    assert(content.startsWith('<svg ') && content.includes('</svg>'), `Invalid SVG in ${rel}`);
    assert(!content.includes('<script') && !content.includes('<foreignObject'), `Unsafe tag in ${rel}`);
  }

  const gifPath = resolve(process.cwd(), 'output/pursuit.gif');
  assert(existsSync(gifPath), 'Missing output/pursuit.gif');
  const gifSize = statSync(gifPath).size;
  assert(gifSize > 20000 && gifSize <= 8 * 1024 * 1024, `pursuit.gif out of 8MB budget (${gifSize} bytes)`);
  const gifBuf = readFileSync(gifPath);
  assert(gifBuf.subarray(0, 6).toString('ascii') === 'GIF89a', 'Invalid GIF header');
  assert(gifBuf.includes(Buffer.from('NETSCAPE2.0', 'ascii')), 'GIF missing NETSCAPE2.0 loop extension');

  const webpPath = resolve(process.cwd(), 'output/pursuit-hero.webp');
  assert(existsSync(webpPath), 'Missing output/pursuit-hero.webp');
  const webpSize = statSync(webpPath).size;
  assert(webpSize > 20000 && webpSize <= 8 * 1024 * 1024, `pursuit-hero.webp out of 8MB budget (${webpSize} bytes)`);
  const webpBuf = readFileSync(webpPath);
  assert(
    webpBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      webpBuf.subarray(8, 12).toString('ascii') === 'WEBP',
    'Invalid WebP RIFF/WEBP header'
  );

  const posterPath = resolve(process.cwd(), 'output/pursuit-poster.png');
  assert(existsSync(posterPath) && statSync(posterPath).size > 5000, 'Missing or empty output/pursuit-poster.png');

  console.log('ALL QA CHECKS PASSED:', {
    source: data.source,
    days: data.days.length,
    actualContributionCount: data.actualContributionCount,
    emptyDays: data.emptyContributionDaysCount,
    svgAssets: svgFiles.length,
    pursuitGifBytes: gifSize,
    pursuitWebpBytes: webpSize,
  });
}

runChecks();
