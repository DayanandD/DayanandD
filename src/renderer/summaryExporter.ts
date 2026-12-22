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

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function renderSummarySvg(
  sceneModel: CitySceneModel,
  repoTelemetry?: RepoTelemetrySummary
): string {
  const width = 960;
  const height = 280;
  const data = sceneModel.sourceData;

  const cell = 7.2;
  const gap = 2;
  const hmX = 28;
  const hmY = 160;
  const heatColors = ['#18181B', '#450A0A', '#7F1D1D', '#B91C1C', '#EF3340'] as const;

  let heatmapCells = '';
  let monthLabels = '';
  let lastMonth = -1;

  for (const day of data.days) {
    const x = hmX + day.weekIndex * (cell + gap);
    const y = hmY + day.weekday * (cell + gap);
    heatmapCells += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="1.5" fill="${heatColors[day.level]}"/>`;

    if (day.weekday === 0) {
      const m = Number(day.date.slice(5, 7)) - 1;
      if (m !== lastMonth) {
        lastMonth = m;
        monthLabels += `<text x="${x.toFixed(1)}" y="${hmY - 6}" font-size="9.5" fill="#A1A1AA">${MONTH_NAMES[m]}</text>`;
      }
    }
  }

  // Less / More legend
  const legendX = hmX + 53 * (cell + gap) - 96;
  const legendY = hmY + 7 * (cell + gap) + 14;
  const legendSvg = `
    <text x="${legendX - 28}" y="${legendY + 7}" font-size="9.5" fill="#A1A1AA">Less</text>
    ${heatColors.map((c, i) => `<rect x="${legendX + i * 11}" y="${legendY}" width="8" height="8" rx="1.5" fill="${c}"/>`).join('')}
    <text x="${legendX + 60}" y="${legendY + 7}" font-size="9.5" fill="#A1A1AA">More</text>
  `;

  // Top Languages Donut
  const langs = (repoTelemetry?.languages ?? []).slice(0, 5);
  const totalCount = langs.reduce((s, l) => s + l.count, 0) || 1;
  let angleCursor = 0;
  let donutArcs = '';
  let langLegend = '';

  langs.forEach((lang, idx) => {
    const sweep = Math.max(4, (lang.count / totalCount) * 356);
    donutArcs += `<path d="${donutArc(688, 162, 42, angleCursor, angleCursor + sweep)}" fill="none" stroke="${lang.color}" stroke-width="14"/>`;
    angleCursor += sweep + 1;

    const ly = 122 + idx * 22;
    langLegend += `
      <rect x="756" y="${ly - 8}" width="9" height="9" rx="2" fill="${lang.color}"/>
      <text x="772" y="${ly}" font-size="11.5" fill="#F5F5F5">${lang.name}</text>
      <text x="918" y="${ly}" text-anchor="end" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="11.5" fill="#A1A1AA">${lang.percentage}%</text>`;
  });

  const stats = [
    { label: 'TOTAL CONTRIBUTIONS', value: data.actualContributionCount.toLocaleString(), accent: '#EF3340' },
    { label: 'CURRENT STREAK', value: `${data.currentStreak} days`, accent: '#00E5FF' },
    { label: 'LONGEST STREAK', value: `${data.longestStreak} days`, accent: '#8B5CF6' },
    { label: 'ACTIVE DAYS', value: `${data.activeDays}`, accent: '#F5F5F5' },
    { label: 'DAYS WITHOUT CONTRIBUTIONS', value: `${data.emptyContributionDaysCount}`, accent: '#A1A1AA' },
  ];

  const statCards = stats
    .map((s, i) => {
      const w = i === 4 ? 148 : 102;
      const x = 28 + i * 112;
      return `
      <rect x="${x}" y="58" width="${w}" height="54" rx="8" fill="#11131A" stroke="#1F2433"/>
      <text x="${x + 10}" y="76" font-size="8.5" font-weight="600" fill="#A1A1AA">${s.label}</text>
      <text x="${x + 10}" y="100" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="16" font-weight="700" fill="${s.accent}">${s.value}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Contribution Summary for ${data.username}">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <text x="28" y="34" font-size="14" font-weight="700" fill="#F5F5F5">CONTRIBUTION SUMMARY · LAST 12 MONTHS</text>
    <text x="${width - 28}" y="34" text-anchor="end" font-size="11" fill="#A1A1AA">Source: GitHub · Updated ${data.lastContributionDate}</text>
    ${statCards}
    <text x="28" y="138" font-size="11" font-weight="700" fill="#F5F5F5">DAILY ACTIVITY · LAST 12 MONTHS</text>
    ${monthLabels}
    ${heatmapCells}
    ${legendSvg}
    <rect x="610" y="58" width="322" height="196" rx="10" fill="#11131A" stroke="#1F2433"/>
    <text x="628" y="80" font-size="10.5" font-weight="700" fill="#F5F5F5">LANGUAGES ACROSS PUBLIC REPOSITORIES</text>
    ${donutArcs}
    ${langLegend}
  </g>
</svg>`;
}
