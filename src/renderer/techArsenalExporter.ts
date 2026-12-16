import type { RepoTelemetrySummary } from '../types.ts';

interface TechItem {
  readonly name: string;
  readonly group: 'core' | 'repo';
}

const CORE_STACK: readonly TechItem[] = [
  { name: 'C#', group: 'core' },
  { name: '.NET', group: 'core' },
  { name: 'ASP.NET Core', group: 'core' },
  { name: 'EF Core', group: 'core' },
  { name: 'PostgreSQL', group: 'core' },
  { name: 'React', group: 'core' },
  { name: 'TypeScript', group: 'core' },
];

export function renderTechArsenalSvg(repoTelemetry?: RepoTelemetrySummary): string {
  const width = 960;
  const height = 170;

  const repoLangs = (repoTelemetry?.languages ?? [])
    .map((l) => l.name)
    .filter((name) => !CORE_STACK.some((c) => c.name.toLowerCase() === name.toLowerCase()));

  const items: TechItem[] = [
    ...CORE_STACK,
    ...repoLangs.slice(0, 5).map((name) => ({ name, group: 'repo' as const })),
  ];

  const cols = 4;
  const pillW = 212;
  const pillH = 32;
  const gapX = 16;
  const gapY = 10;
  const startX = 28;
  const startY = 50;

  const pills = items
    .map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (pillW + gapX);
      const y = startY + row * (pillH + gapY);
      const accent = item.group === 'core' ? '#EF3340' : '#00E5FF';

      return `
      <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="8" fill="#11131A" stroke="#1F2433" stroke-width="1.2"/>
      <rect x="${x + 10}" y="${y + 10}" width="5" height="12" rx="2" fill="${accent}"/>
      <text x="${x + 24}" y="${y + 21}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="12.5" font-weight="600" fill="#F5F5F5">${item.name}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Technology Stack">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="32" font-size="13" font-weight="700" fill="#EF3340">$ stack --ls</text>
    <text x="${width - 28}" y="32" text-anchor="end" font-size="11" fill="#A1A1AA">Core Stack &amp; Repository Languages</text>
  </g>
  ${pills}
</svg>`;
}
