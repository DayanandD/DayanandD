import type { CitySceneModel, ContributionIntensity, ThemeMode } from '../types.ts';

interface IsoTheme {
  bgTop: string;
  bgBottom: string;
  cardBorder: string;
  textPrimary: string;
  textMuted: string;
  accentCrimson: string;
  accentCyan: string;
  water: string;
  islandTop: string;
  islandLeft: string;
  islandRight: string;
  emptyPlot: string;
  emptyMarker: string;
  levels: Record<ContributionIntensity, { top: string; left: string; right: string; window: string }>;
}

const ISO_THEMES: Record<ThemeMode, IsoTheme> = {
  day: {
    bgTop: '#F8FAFC',
    bgBottom: '#E2E8F0',
    cardBorder: '#CBD5E1',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    accentCrimson: '#EF3340',
    accentCyan: '#0284C7',
    water: '#38BDF8',
    islandTop: '#E2E8F0',
    islandLeft: '#CBD5E1',
    islandRight: '#94A3B8',
    emptyPlot: '#BAE6FD',
    emptyMarker: '#EF3340',
    levels: {
      0: { top: '#CBD5E1', left: '#94A3B8', right: '#64748B', window: '#94A3B8' },
      1: { top: '#334155', left: '#1E293B', right: '#0F172A', window: '#00E5FF' },
      2: { top: '#4C1D95', left: '#3B0764', right: '#2E1065', window: '#8B5CF6' },
      3: { top: '#B91C1C', left: '#991B1B', right: '#7F1D1D', window: '#EF3340' },
      4: { top: '#EF3340', left: '#DC2626', right: '#991B1B', window: '#F5F5F5' },
    },
  },
  night: {
    bgTop: '#08090D',
    bgBottom: '#11131A',
    cardBorder: '#1F2433',
    textPrimary: '#F5F5F5',
    textMuted: '#A1A1AA',
    accentCrimson: '#EF3340',
    accentCyan: '#00E5FF',
    water: '#06283D',
    islandTop: '#161922',
    islandLeft: '#11131A',
    islandRight: '#08090D',
    emptyPlot: '#082032',
    emptyMarker: '#00E5FF',
    levels: {
      0: { top: '#18181B', left: '#11131A', right: '#08090D', window: '#18181B' },
      1: { top: '#1E293B', left: '#111827', right: '#090D16', window: '#00E5FF' },
      2: { top: '#312E81', left: '#1E1B4B', right: '#151236', window: '#8B5CF6' },
      3: { top: '#7F1D1D', left: '#5C1118', right: '#3F0A0F', window: '#EF3340' },
      4: { top: '#EF3340', left: '#B91C1C', right: '#7F1D1D', window: '#00E5FF' },
    },
  },
};

function isoBlock(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  h: number,
  colors: { top: string; left: string; right: string; window?: string }
): string {
  const topY = cy - h;
  const topFace = `<polygon points="${cx},${topY - ry} ${cx + rx},${topY} ${cx},${topY + ry} ${cx - rx},${topY}" fill="${colors.top}"/>`;
  const leftFace = `<polygon points="${cx - rx},${topY} ${cx},${topY + ry} ${cx},${cy + ry} ${cx - rx},${cy}" fill="${colors.left}"/>`;
  const rightFace = `<polygon points="${cx},${topY + ry} ${cx + rx},${topY} ${cx + rx},${cy} ${cx},${cy + ry}" fill="${colors.right}"/>`;

  let windows = '';
  if (h > 14 && colors.window) {
    const rows = Math.min(5, Math.floor(h / 11));
    for (let i = 1; i <= rows; i++) {
      const wy = cy - i * (h / (rows + 1));
      windows += `<line x1="${(cx - rx * 0.65).toFixed(1)}" y1="${(wy + ry * 0.25).toFixed(1)}" x2="${(cx - rx * 0.2).toFixed(1)}" y2="${(wy + ry * 0.55).toFixed(1)}" stroke="${colors.window}" stroke-width="1.35" stroke-opacity="0.88"/>`;
      windows += `<line x1="${(cx + rx * 0.2).toFixed(1)}" y1="${(wy + ry * 0.55).toFixed(1)}" x2="${(cx + rx * 0.65).toFixed(1)}" y2="${(wy + ry * 0.25).toFixed(1)}" stroke="${colors.window}" stroke-width="1.35" stroke-opacity="0.88"/>`;
    }
  }

  return `${leftFace}${rightFace}${topFace}${windows}`;
}

export function renderCitySvg(sceneModel: CitySceneModel, mode: ThemeMode): string {
  const width = 960;
  const height = 460;
  const theme = ISO_THEMES[mode];
  const data = sceneModel.sourceData;
  const totalWeeks = sceneModel.totalWeeks;

  const rx = 7.4;
  const ry = 3.85;
  const originX = 128;
  const originY = 235;

  const project = (w: number, d: number) => ({
    x: originX + (w * 1.05 - d * 1.05) * rx + w * 0.3,
    y: originY + (w * 1.05 + d * 1.05) * ry - w * 1.45,
  });

  const sortedPlots = [...sceneModel.plots].sort((a, b) => {
    if (a.isoDepth !== b.isoDepth) return a.isoDepth - b.isoDepth;
    return a.day.weekIndex - b.day.weekIndex;
  });

  const p0 = project(-1, -1);
  const p1 = project(totalWeeks, -1);
  const p2 = project(totalWeeks, 7);
  const p3 = project(-1, 7);

  const islandBase = `
    <polygon points="${p0.x},${p0.y + 8} ${p1.x},${p1.y + 8} ${p2.x},${p2.y + 8} ${p3.x},${p3.y + 8}" fill="${theme.water}" opacity="0.6"/>
    <polygon points="${p0.x},${p0.y} ${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}" fill="${theme.islandTop}"/>
    <polygon points="${p3.x},${p3.y} ${p2.x},${p2.y} ${p2.x},${p2.y + 12} ${p3.x},${p3.y + 12}" fill="${theme.islandLeft}"/>
    <polygon points="${p1.x},${p1.y} ${p2.x},${p2.y} ${p2.x},${p2.y + 12} ${p1.x},${p1.y + 12}" fill="${theme.islandRight}"/>
  `;

  let skyDecor = '';
  if (mode === 'night') {
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 97 + 41) % (width - 40)) + 20;
      const sy = ((i * 53 + 17) % 150) + 18;
      const r = (i % 3) * 0.45 + 0.7;
      const c = i % 5 === 0 ? '#00E5FF' : i % 7 === 0 ? '#EF3340' : '#F5F5F5';
      skyDecor += `<circle cx="${sx}" cy="${sy}" r="${r}" fill="${c}" opacity="${0.3 + (i % 4) * 0.14}"/>`;
    }
  } else {
    skyDecor += `<circle cx="860" cy="72" r="22" fill="#EF3340" opacity="0.75"/>`;
  }

  let cityElements = '';
  for (const plot of sortedPlots) {
    const { x, y } = project(plot.day.weekIndex, plot.day.weekday);
    if (plot.isEmpty) {
      cityElements += `<polygon points="${x},${y - ry * 0.85} ${x + rx * 0.85},${y} ${x},${y + ry * 0.85} ${x - rx * 0.85},${y}" fill="${theme.emptyPlot}"/>`;
      cityElements += `<circle cx="${x.toFixed(1)}" cy="${(y - 2.2).toFixed(1)}" r="2.2" fill="${theme.emptyMarker}"/>`;
    } else {
      const bHeight = 6 + plot.buildingHeight * 13.5;
      const colors = theme.levels[plot.day.level];
      cityElements += isoBlock(x, y, rx * 0.88, ry * 0.88, bHeight, colors);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="DAYANAND.D Cyberpunk Living City">
  <defs>
    <linearGradient id="sky-${mode}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBottom}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="url(#sky-${mode})" stroke="${theme.cardBorder}" stroke-width="1.5"/>
  ${skyDecor}
  <g>
    ${islandBase}
    ${cityElements}
  </g>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="36" font-size="14" font-weight="700" fill="${theme.accentCrimson}">$ city --render · DAYANAND.D</text>
    <text x="28" y="57" font-size="12" fill="${theme.textMuted}">${data.actualContributionCount.toLocaleString()} contributions · ${data.activeDays} active days · ${data.emptyContributionDaysCount} empty plots · ${data.currentStreak}d streak</text>
    <text x="${width - 28}" y="${height - 18}" text-anchor="end" font-size="11" fill="${theme.accentCyan}">${mode === 'night' ? 'CYBERPUNK NIGHT' : 'DAYLIGHT GRID'} · ${totalWeeks}w · ${data.source}</text>
  </g>
</svg>`;
}
