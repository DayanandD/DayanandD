import type { CitySceneModel } from '../types.ts';

export function renderSummarySvg(sceneModel: CitySceneModel): string {
  const width = 960;
  const height = 216;
  const data = sceneModel.sourceData;

  const recentWeeks = sceneModel.weeklyTotals.slice(-24);
  const maxWeek = Math.max(1, ...recentWeeks);

  const bars = recentWeeks
    .map((val, idx) => {
      const barH = Math.max(4, Math.round((val / maxWeek) * 56));
      const x = 540 + idx * 16;
      const y = 154 - barH;
      const color = val > maxWeek * 0.65 ? '#EF3340' : val > maxWeek * 0.35 ? '#8B5CF6' : '#00E5FF';
      return `<rect x="${x}" y="${y}" width="10" height="${barH}" rx="2" fill="${color}"/>`;
    })
    .join('\n    ');

  const stats = [
    { label: 'TOTAL CONTRIBUTIONS', value: data.actualContributionCount.toLocaleString(), accent: '#EF3340' },
    { label: 'CURRENT STREAK', value: `${data.currentStreak} days`, accent: '#00E5FF' },
    { label: 'LONGEST STREAK', value: `${data.longestStreak} days`, accent: '#8B5CF6' },
    { label: 'ACTIVE / EMPTY DAYS', value: `${data.activeDays} / ${data.emptyContributionDaysCount}`, accent: '#F5F5F5' },
  ];

  const statCards = stats
    .map((s, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 28 + col * 242;
      const y = 62 + row * 64;
      return `
      <rect x="${x}" y="${y}" width="226" height="54" rx="10" fill="#11131A" stroke="#1F2433"/>
      <text x="${x + 14}" y="${y + 20}" font-size="10" font-weight="600" letter-spacing="0.7" fill="#A1A1AA">${s.label}</text>
      <text x="${x + 14}" y="${y + 42}" font-size="18" font-weight="800" fill="${s.accent}">${s.value}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Contribution Telemetry for ${data.username}">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="36" font-size="13.5" font-weight="700" fill="#EF3340">$ stats --telemetry · @${data.username}</text>
    <text x="${width - 28}" y="36" text-anchor="end" font-size="11.5" fill="#A1A1AA">Source: ${data.source} · Latest: ${data.lastContributionDate}</text>
    ${statCards}
    <rect x="520" y="62" width="412" height="118" rx="10" fill="#11131A" stroke="#1F2433"/>
    <text x="540" y="84" font-size="10" font-weight="600" letter-spacing="0.7" fill="#A1A1AA">24-WEEK CONTRIBUTION VELOCITY</text>
    ${bars}
    <text x="540" y="170" font-size="10.5" fill="#A1A1AA">Peak day: ${data.maxDailyCount} commits · Intensity: Crimson / Violet / Cyan</text>
  </g>
</svg>`;
}
