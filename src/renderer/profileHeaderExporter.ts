import type { HeaderStyle, ThemeMode } from '../types.ts';

// 9x9 crisp "DD" monogram pixel-art matrix
const DD_MONOGRAM: readonly string[] = [
  '111100000',
  '122210000',
  '120021000',
  '120021110',
  '120023331',
  '122213003',
  '111103003',
  '000003331',
  '000001110',
];

// 5x7 pixel font for "DAYANAND"
const PIXEL_LETTERS: Record<string, readonly string[]> = {
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
};

function renderPixelWord(word: string, startX: number, startY: number, cell: number, color: string): string {
  let out = '';
  for (let li = 0; li < word.length; li++) {
    const glyph = PIXEL_LETTERS[word[li]];
    if (!glyph) continue;
    const gx = startX + li * (cell * 6);
    for (let r = 0; r < glyph.length; r++) {
      for (let c = 0; c < glyph[r].length; c++) {
        if (glyph[r][c] === '1') {
          out += `<rect x="${gx + c * cell}" y="${startY + r * cell}" width="${cell - 1}" height="${cell - 1}" rx="1" fill="${color}"/>`;
        }
      }
    }
  }
  return out;
}

export function renderProfileHeaderSvg(
  mode: ThemeMode,
  headerStyle: HeaderStyle = 'pixel'
): string {
  const width = 960;
  const height = 216;
  const isDark = mode === 'night';

  const bg = isDark ? '#08090D' : '#F8FAFC';
  const card = isDark ? '#11131A' : '#FFFFFF';
  const border = isDark ? '#1F2433' : '#CBD5E1';
  const textPrimary = isDark ? '#F5F5F5' : '#0F172A';
  const textSecondary = isDark ? '#D4D4D8' : '#334155';
  const textMuted = isDark ? '#A1A1AA' : '#475569';
  const crimson = '#EF3340';
  const cyan = isDark ? '#00E5FF' : '#0284C7';

  if (headerStyle === 'professional') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Dayanand Dongare — Software Engineer | Backend and Full-Stack Development">
  <rect width="${width}" height="${height}" rx="14" fill="${bg}"/>
  <rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="12" fill="${card}" stroke="${border}" stroke-width="1.5"/>
  <rect x="34" y="36" width="4" height="144" rx="2" fill="${crimson}"/>
  <rect x="34" y="138" width="4" height="42" rx="2" fill="${cyan}"/>
  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif">
    <text x="58" y="82" font-size="34" font-weight="800" letter-spacing="1.2" fill="${textPrimary}">Dayanand Dongare</text>
    <text x="58" y="114" font-size="16.5" font-weight="600" fill="${textSecondary}">Software Engineer | Backend &amp; Full-Stack Development</text>
  </g>
  <line x1="58" y1="134" x2="${width - 40}" y2="134" stroke="${border}" stroke-width="1"/>
  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif">
    <text x="58" y="162" font-size="13.5" font-weight="600" fill="${cyan}">C# · .NET · ASP.NET Core · EF Core · PostgreSQL · React · TypeScript</text>
    <text x="${width - 40}" y="162" text-anchor="end" font-size="12.5" fill="${textMuted}">@DayanandD · Ahmedabad, India</text>
  </g>
</svg>`;
  }

  // Default: 'pixel' style (DD monogram + crisp pixel-grid DAYANAND + exact identity text)
  const monoSize = 15;
  const monoX = 36;
  const monoY = 40;
  let monogramSvg = '';
  for (let r = 0; r < DD_MONOGRAM.length; r++) {
    for (let c = 0; c < DD_MONOGRAM[r].length; c++) {
      const ch = DD_MONOGRAM[r][c];
      if (ch === '0') continue;
      const fill = ch === '3' ? cyan : ch === '2' ? crimson : isDark ? '#991B1B' : '#B91C1C';
      monogramSvg += `<rect x="${monoX + c * monoSize}" y="${monoY + r * monoSize}" width="${monoSize - 2}" height="${monoSize - 2}" rx="2" fill="${fill}"/>`;
    }
  }

  const pixelWord = renderPixelWord('DAYANAND', 214, 38, 8, crimson);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Dayanand Dongare — Software Engineer | Backend and Full-Stack Development">
  <rect width="${width}" height="${height}" rx="14" fill="${bg}"/>
  <rect x="10" y="10" width="${width - 20}" height="${height - 20}" rx="12" fill="${card}" stroke="${border}" stroke-width="1.5"/>

  <rect x="26" y="28" width="154" height="160" rx="10" fill="${bg}" stroke="${crimson}" stroke-opacity="0.45" stroke-width="1.2"/>
  ${monogramSvg}

  ${pixelWord}

  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif">
    <text x="214" y="120" font-size="18" font-weight="700" fill="${textPrimary}">Dayanand Dongare</text>
    <text x="214" y="144" font-size="14.5" font-weight="600" fill="${textSecondary}">Software Engineer | Backend &amp; Full-Stack Development</text>
  </g>

  <line x1="214" y1="158" x2="${width - 34}" y2="158" stroke="${border}" stroke-width="1"/>

  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="214" y="180" font-size="12.5" font-weight="600" fill="${cyan}">C# · .NET · ASP.NET Core · EF Core · PostgreSQL · React · TypeScript</text>
    <text x="${width - 34}" y="180" text-anchor="end" font-size="11.5" fill="${textMuted}">@DayanandD</text>
  </g>
</svg>`;
}
