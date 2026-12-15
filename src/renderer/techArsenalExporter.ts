interface TechItem {
  readonly name: string;
  readonly category: 'backend' | 'frontend' | 'data' | 'tooling';
}

const TECH_ITEMS: readonly TechItem[] = [
  { name: 'C#', category: 'backend' },
  { name: '.NET', category: 'backend' },
  { name: 'ASP.NET Core', category: 'backend' },
  { name: 'EF Core', category: 'backend' },
  { name: 'PostgreSQL', category: 'data' },
  { name: 'React', category: 'frontend' },
  { name: 'TypeScript', category: 'frontend' },
  { name: 'JavaScript', category: 'frontend' },
  { name: 'REST APIs', category: 'backend' },
  { name: 'Docker', category: 'tooling' },
  { name: 'Git', category: 'tooling' },
  { name: 'Java', category: 'backend' },
];

const CATEGORY_COLORS: Record<TechItem['category'], string> = {
  backend: '#EF3340',
  frontend: '#00E5FF',
  data: '#8B5CF6',
  tooling: '#A1A1AA',
};

export function renderTechArsenalSvg(): string {
  const width = 960;
  const height = 178;

  const cols = 4;
  const pillW = 212;
  const pillH = 34;
  const gapX = 16;
  const gapY = 10;
  const startX = 28;
  const startY = 52;

  const pills = TECH_ITEMS.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (pillW + gapX);
    const y = startY + row * (pillH + gapY);
    const accent = CATEGORY_COLORS[item.category];

    return `
    <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="8" fill="#11131A" stroke="#1F2433" stroke-width="1.2"/>
    <rect x="${x + 10}" y="${y + 11}" width="6" height="12" rx="2" fill="${accent}"/>
    <text x="${x + 26}" y="${y + 22}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13" font-weight="600" fill="#F5F5F5">${item.name}</text>
    <text x="${x + pillW - 12}" y="${y + 21}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10" fill="#A1A1AA">${item.category}</text>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Technology Arsenal for Dayanand Dongare">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="32" font-size="13" font-weight="700" fill="#EF3340">$ stack --arsenal</text>
    <text x="${width - 28}" y="32" text-anchor="end" font-size="11" fill="#A1A1AA">Backend · Full Stack · Verified Stack</text>
  </g>
  ${pills}
</svg>`;
}
