import type { ThemeMode } from '../types.ts';

// 14x14 original crimson pixel-art developer portrait matrix (0=bg, 1=dark, 2=mid, 3=bright crimson, 4=cyan eye glint)
const PORTRAIT_GRID: readonly string[] = [
  '00001111110000',
  '00012222221000',
  '00123333332100',
  '00123222232100',
  '01232111123210',
  '01221411412210',
  '01221111112210',
  '00122122122100',
  '00112211221100',
  '00012222221000',
  '00123211232100',
  '01233211233210',
  '01222211222210',
  '00111100111100',
];

export function renderProfileHeaderSvg(mode: ThemeMode): string {
  const width = 960;
  const height = 240;
  const isDark = mode === 'night';

  const bg = isDark ? '#08090D' : '#F8FAFC';
  const card = isDark ? '#11131A' : '#FFFFFF';
  const border = isDark ? '#1F2433' : '#CBD5E1';
  const textPrimary = isDark ? '#F5F5F5' : '#0F172A';
  const textMuted = isDark ? '#A1A1AA' : '#475569';
  const crimson = '#EF3340';
  const cyan = isDark ? '#00E5FF' : '#0284C7';
  const violet = '#8B5CF6';

  const pxSize = 11;
  const startX = 34;
  const startY = 43;

  let portraitPixels = '';
  for (let r = 0; r < PORTRAIT_GRID.length; r++) {
    for (let c = 0; c < PORTRAIT_GRID[r].length; c++) {
      const ch = PORTRAIT_GRID[r][c];
      if (ch === '0') continue;
      let fill = '#3F0D14';
      if (ch === '2') fill = '#991B1B';
      if (ch === '3') fill = crimson;
      if (ch === '4') fill = cyan;
      const x = startX + c * pxSize;
      const y = startY + r * pxSize;
      portraitPixels += `<rect x="${x}" y="${y}" width="${pxSize - 1}" height="${pxSize - 1}" rx="1.5" fill="${fill}"/>`;
    }
  }

  // Subtle horizontal scanlines (static, GitHub-safe)
  let scanlines = '';
  for (let y = 16; y < height - 16; y += 6) {
    scanlines += `<line x1="16" y1="${y}" x2="${width - 16}" y2="${y}" stroke="${isDark ? '#FFFFFF' : '#0F172A'}" stroke-opacity="0.025" stroke-width="1"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="DAYANAND DONGARE — BUILD. BREAK. ENGINEER.">
  <rect width="${width}" height="${height}" rx="14" fill="${bg}"/>
  <rect x="12" y="12" width="${width - 24}" height="${height - 24}" rx="12" fill="${card}" stroke="${border}" stroke-width="1.5"/>

  <!-- Portrait Frame -->
  <rect x="26" y="34" width="170" height="172" rx="10" fill="${bg}" stroke="${crimson}" stroke-opacity="0.45" stroke-width="1.2"/>
  ${portraitPixels}

  <!-- Glitch Accent Bars -->
  <rect x="220" y="42" width="44" height="4" fill="${crimson}"/>
  <rect x="270" y="42" width="18" height="4" fill="${cyan}"/>
  <rect x="294" y="42" width="10" height="4" fill="${violet}"/>

  <g font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace">
    <text x="314" y="47" font-size="11" fill="${textMuted}">$ whoami --identity</text>
  </g>

  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <!-- Subtle Cyan/Crimson Glitch Offset Layer -->
    <text x="222" y="92" font-size="34" font-weight="900" letter-spacing="2" fill="${cyan}" opacity="0.28">DAYANAND DONGARE</text>
    <text x="220" y="92" font-size="34" font-weight="900" letter-spacing="2" fill="${crimson}">DAYANAND DONGARE</text>

    <text x="220" y="120" font-size="15" font-weight="800" letter-spacing="3.5" fill="${textPrimary}">BUILD. BREAK. ENGINEER.</text>
    <text x="220" y="148" font-size="13.5" font-weight="600" fill="${textMuted}">Software Engineer | 5+ Years Experience · Backend &amp; Full Stack Development</text>
  </g>

  <line x1="220" y1="164" x2="${width - 34}" y2="164" stroke="${border}" stroke-width="1"/>

  <g font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace">
    <text x="220" y="188" font-size="12" font-weight="600" fill="${cyan}">C#  |  .NET  |  ASP.NET Core  |  EF Core</text>
    <text x="220" y="206" font-size="12" fill="${textMuted}">PostgreSQL  |  React  |  TypeScript  |  REST APIs</text>
    <text x="${width - 34}" y="206" text-anchor="end" font-size="11" fill="${crimson}">@DayanandD · Ahmedabad</text>
  </g>

  ${scanlines}
</svg>`;
}
