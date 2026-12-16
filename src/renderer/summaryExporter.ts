import type { CitySceneModel, RepoTelemetrySummary } from '../types.ts';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function donutArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

export function renderSummarySvg(
  sceneModel: CitySceneModel,
  repoTelemetry?: RepoTelemetrySummary
): string {
  const width = 960;
  const height = 270;
  const data = sceneModel.sourceData;

  // 12-month red streak heatmap (53x7)
  const cell = 7;
  const gap = 2;
  const hmX = 28;
  const hmY = 144;
  const heatColors = ['#18181B', '#450A0A', '#7F1D1D', '#B91C1C', '#EF3340'] as const;

  let heatmapCells = '';
  for (const day of data.days) {
    const x = hmX + day.weekIndex * (cell + gap);
    const y = hmY + day.weekday * (cell + gap);
    heatmapCells += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="${heatColors[day.level]}"/>`;
  }

  // Top Languages Donut (computed from real GitHub Repos API)
  const langs = (repoTelemetry?.languages ?? []).slice(0, 5);
  const totalCount = langs.reduce((s, l) => s + l.count, 0) || 1;
  let angleCursor = 0;
  let donutArcs = '';
  let langLegend = '';

  langs.forEach((lang, idx) => {
    const sweep = Math.max(4, (lang.count / totalCount) * 356);
    donutArcs += `<path d="${donutArc(690, 145, 42, angleCursor, angleCursor + sweep)}" fill="none" stroke="${lang.color}" stroke-width="14"/>`;
    angleCursor += sweep + 1;

    const ly = 104 + idx * 22;
    langLegend += `
      <rect x="760" y="${ly - 8}" width="9" height="9" rx="2" fill="${lang.color}"/>
      <text x="775" y="${ly}" font-size="11.5" fill="#F5F5F5">${lang.name}</text>
      <text x="920" y="${ly}" text-anchor="end" font-size="11.5" fill="#A1A1AA">${lang.percentage}%</text>`;
  });

  const stats = [
    { label: 'CONTRIBUTIONS', value: data.actualContributionCount.toLocaleString(), accent: '#EF3340' },
    { label: 'CURRENT STREAK', value: `${data.currentStreak}d`, accent: '#00E5FF' },
    { label: 'LONGEST STREAK', value: `${data.longestStreak}d`, accent: '#8B5CF6' },
    { label: 'ACTIVE / EMPTY', value: `${data.activeDays} / ${data.emptyContributionDaysCount}`, accent: '#F5F5F5' },
  ];

  const statCards = stats
    .map((s, i) => {
      const x = 28 + i * 140;
      return `
      <rect x="${x}" y="58" width="130" height="52" rx="8" fill="#11131A" stroke="#1F2433"/>
      <text x="${x + 12}" y="76" font-size="9.5" font-weight="600" fill="#A1A1AA">${s.label}</text>
      <text x="${x + 12}" y="98" font-size="17" font-weight="800" fill="${s.accent}">${s.value}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="GitHub Telemetry for ${data.username}">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="34" font-size="13.5" font-weight="700" fill="#EF3340">$ stats --telemetry · @${data.username}</text>
    <text x="${width - 28}" y="34" text-anchor="end" font-size="11" fill="#A1A1AA">Source: ${data.source} · Latest: ${data.lastContributionDate}</text>
    ${statCards}
    <text x="28" y="132" font-size="10.5" font-weight="600" fill="#A1A1AA">12-MONTH STREAK HEATMAP</text>
    ${heatmapCells}
    <rect x="610" y="58" width="322" height="184" rx="10" fill="#11131A" stroke="#1F2433"/>
    <text x="628" y="80" font-size="10.5" font-weight="600" fill="#A1A1AA">TOP REPO LANGUAGES (${repoTelemetry?.publicRepoCount ?? 0} REPOS)</text>
    ${donutArcs}
    ${langLegend}
  </g>
</svg>`;
}
