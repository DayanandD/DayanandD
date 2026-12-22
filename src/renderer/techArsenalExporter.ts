import type { RepoTelemetrySummary } from '../types.ts';

interface SkillGroup {
  readonly category: string;
  readonly accent: string;
  readonly items: readonly string[];
}

export function renderTechArsenalSvg(repoTelemetry?: RepoTelemetrySummary): string {
  const width = 960;
  const height = 196;

  const evidencedLangs = (repoTelemetry?.languages ?? []).map((l) => l.name);
  const langItems = Array.from(
    new Set(['C#', 'TypeScript', 'JavaScript', 'Java', ...evidencedLangs])
  ).slice(0, 6);

  const groups: readonly SkillGroup[] = [
    { category: 'Backend', accent: '#EF3340', items: ['.NET', 'ASP.NET Core', 'EF Core'] },
    { category: 'Frontend', accent: '#00E5FF', items: ['React', 'HTML', 'CSS'] },
    { category: 'Database', accent: '#8B5CF6', items: ['PostgreSQL'] },
    { category: 'Languages', accent: '#F59E0B', items: langItems },
  ];

  const rowsSvg = groups
    .map((g, rowIdx) => {
      const y = 62 + rowIdx * 32;
      const pills = g.items
        .map((item, i) => {
          const x = 152 + i * 128;
          return `<rect x="${x}" y="${y - 16}" width="118" height="24" rx="6" fill="#11131A" stroke="#1F2433"/><text x="${x + 59}" y="${y}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#F5F5F5">${item}</text>`;
        })
        .join('');
      return `
        <rect x="28" y="${y - 13}" width="4" height="18" rx="2" fill="${g.accent}"/>
        <text x="42" y="${y}" font-size="12" font-weight="700" fill="#A1A1AA">${g.category}</text>
        ${pills}`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Core Stack and Technical Skills">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <text x="28" y="34" font-size="14" font-weight="700" fill="#F5F5F5">CORE STACK</text>
    <text x="${width - 28}" y="34" text-anchor="end" font-size="11" fill="#A1A1AA">Backend · Frontend · Database · Repository Languages</text>
    ${rowsSvg}
  </g>
</svg>`;
}
