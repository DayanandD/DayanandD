import {
  fitIsometricViewport,
  projectToScreen,
  type IsoViewport,
} from '../city/projection.ts';
import { CANAL_HALF_WIDTH } from '../city/sceneModel.ts';
import { renderIsoModel } from '../models/svgRenderer.ts';
import { VEHICLE_MODELS } from '../models/vehicles.ts';
import {
  firingEventsAt,
  LOOP_SECONDS,
  markerStateAt,
  pursuitLevelAt,
  searchlightAt,
  speechAt,
  theftScheduleFor,
  thiefPoseAt,
  unitsAt,
} from '../pursuit/timeline.ts';
import type { CityPlotModel, CitySceneModel, ContributionIntensity, ThemeMode } from '../types.ts';

interface IsoTheme {
  bgTop: string;
  bgBottom: string;
  cardBorder: string;
  textPrimary: string;
  textMuted: string;
  accentCrimson: string;
  accentCyan: string;
  water: string;
  road: string;
  bridge: string;
  islandTop: string;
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
    road: '#475569',
    bridge: '#94A3B8',
    islandTop: '#E2E8F0',
    emptyPlot: '#CBD5E1',
    emptyMarker: '#0284C7',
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
    water: '#051E30',
    road: '#181C28',
    bridge: '#2A3147',
    islandTop: '#141722',
    emptyPlot: '#161A24',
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

function quadPoints(x1: number, z1: number, x2: number, z2: number, y: number, vp: IsoViewport): string {
  const p1 = projectToScreen(x1, y, z1, vp);
  const p2 = projectToScreen(x2, y, z1, vp);
  const p3 = projectToScreen(x2, y, z2, vp);
  const p4 = projectToScreen(x1, y, z2, vp);
  return `${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)} ${p4.x.toFixed(1)},${p4.y.toFixed(1)}`;
}

function drawIsoPrism(
  cx: number,
  cz: number,
  halfW: number,
  y0: number,
  h: number,
  vp: IsoViewport,
  colors: { top: string; left: string; right: string; window?: string },
  drawWindows: boolean
): string {
  const b10 = projectToScreen(cx + halfW, y0, cz - halfW, vp);
  const b11 = projectToScreen(cx + halfW, y0, cz + halfW, vp);
  const b01 = projectToScreen(cx - halfW, y0, cz + halfW, vp);

  const t00 = projectToScreen(cx - halfW, y0 + h, cz - halfW, vp);
  const t10 = projectToScreen(cx + halfW, y0 + h, cz - halfW, vp);
  const t11 = projectToScreen(cx + halfW, y0 + h, cz + halfW, vp);
  const t01 = projectToScreen(cx - halfW, y0 + h, cz + halfW, vp);

  const topFace = `<polygon points="${t00.x.toFixed(1)},${t00.y.toFixed(1)} ${t10.x.toFixed(1)},${t10.y.toFixed(1)} ${t11.x.toFixed(1)},${t11.y.toFixed(1)} ${t01.x.toFixed(1)},${t01.y.toFixed(1)}" fill="${colors.top}"/>`;
  const leftFace = `<polygon points="${t01.x.toFixed(1)},${t01.y.toFixed(1)} ${t11.x.toFixed(1)},${t11.y.toFixed(1)} ${b11.x.toFixed(1)},${b11.y.toFixed(1)} ${b01.x.toFixed(1)},${b01.y.toFixed(1)}" fill="${colors.left}"/>`;
  const rightFace = `<polygon points="${t10.x.toFixed(1)},${t10.y.toFixed(1)} ${t11.x.toFixed(1)},${t11.y.toFixed(1)} ${b11.x.toFixed(1)},${b11.y.toFixed(1)} ${b10.x.toFixed(1)},${b10.y.toFixed(1)}" fill="${colors.right}"/>`;

  let windows = '';
  if (drawWindows && h > 0.9 && colors.window) {
    const rows = Math.min(5, Math.floor(h / 0.75));
    for (let i = 1; i <= rows; i++) {
      const wy = y0 + (i * h) / (rows + 1);
      const wL1 = projectToScreen(cx - halfW * 0.65, wy, cz + halfW, vp);
      const wL2 = projectToScreen(cx + halfW * 0.65, wy, cz + halfW, vp);
      const wR1 = projectToScreen(cx + halfW, wy, cz - halfW * 0.65, vp);
      const wR2 = projectToScreen(cx + halfW, wy, cz + halfW * 0.65, vp);
      windows += `<line x1="${wL1.x.toFixed(1)}" y1="${wL1.y.toFixed(1)}" x2="${wL2.x.toFixed(1)}" y2="${wL2.y.toFixed(1)}" stroke="${colors.window}" stroke-width="1.15" stroke-opacity="0.88"/>`;
      windows += `<line x1="${wR1.x.toFixed(1)}" y1="${wR1.y.toFixed(1)}" x2="${wR2.x.toFixed(1)}" y2="${wR2.y.toFixed(1)}" stroke="${colors.window}" stroke-width="1.15" stroke-opacity="0.88"/>`;
    }
  }

  return `${leftFace}${rightFace}${topFace}${windows}`;
}

function drawPlotBuilding(
  plot: CityPlotModel,
  vp: IsoViewport,
  colors: { top: string; left: string; right: string; window: string }
): string {
  const { worldX: x, worldZ: z, buildingHeight: h, style } = plot;
  const title = `<title>${plot.day.date}: ${plot.day.count} contributions</title>`;

  if (style === 'spire') {
    const b1 = drawIsoPrism(x, z, 0.42, 0, h * 0.62, vp, colors, true);
    const b2 = drawIsoPrism(x, z, 0.28, h * 0.62, h * 0.26, vp, colors, true);
    const tip = projectToScreen(x, h * 1.12, z, vp);
    const sL = projectToScreen(x - 0.14, h * 0.88, z + 0.14, vp);
    const sR = projectToScreen(x + 0.14, h * 0.88, z - 0.14, vp);
    const needle = `<polygon points="${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${sL.x.toFixed(1)},${sL.y.toFixed(1)} ${sR.x.toFixed(1)},${sR.y.toFixed(1)}" fill="${colors.window}"/>`;
    return `<g>${title}${b1}${b2}${needle}</g>`;
  }

  if (style === 'terraced') {
    const t1 = drawIsoPrism(x, z, 0.44, 0, h * 0.45, vp, colors, true);
    const t2 = drawIsoPrism(x - 0.05, z - 0.05, 0.32, h * 0.45, h * 0.35, vp, colors, true);
    const t3 = drawIsoPrism(x + 0.05, z + 0.05, 0.2, h * 0.8, h * 0.22, vp, { ...colors, top: colors.window }, false);
    return `<g>${title}${t1}${t2}${t3}</g>`;
  }

  if (style === 'courtyard') {
    const w1 = drawIsoPrism(x - 0.2, z, 0.18, 0, h * 0.9, vp, colors, true);
    const w2 = drawIsoPrism(x + 0.2, z, 0.18, 0, h * 0.84, vp, colors, true);
    return `<g>${title}${w1}${w2}</g>`;
  }

  return `<g>${title}${drawIsoPrism(x, z, 0.4, 0, h, vp, colors, true)}</g>`;
}

export function renderStaticCityLayer(
  sceneModel: CitySceneModel,
  mode: ThemeMode,
  width = 960,
  height = 460
): { bgSvg: string; vp: IsoViewport; theme: IsoTheme } {
  const theme = ISO_THEMES[mode];
  const { minX, maxX, minZ, maxZ } = sceneModel.bounds;
  const vp = fitIsometricViewport(sceneModel.bounds, width, height, 5.4);

  const waterPoly = quadPoints(minX - 1.2, minZ - 1.2, maxX + 1.2, maxZ + 1.2, -0.22, vp);
  let islandsSvg = `<polygon points="${waterPoly}" fill="${theme.water}"/>`;

  const qW = (maxX - minX - CANAL_HALF_WIDTH * 2) / 2;
  const qD = (maxZ - minZ - CANAL_HALF_WIDTH * 2) / 2;
  const qOffX = CANAL_HALF_WIDTH + qW / 2;
  const qOffZ = CANAL_HALF_WIDTH + qD / 2;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * qOffX;
      const cz = sz * qOffZ;
      islandsSvg += `<polygon points="${quadPoints(cx - qW / 2, cz - qD / 2, cx + qW / 2, cz + qD / 2, 0, vp)}" fill="${theme.islandTop}"/>`;
    }
  }

  const roadPts = sceneModel.pursuitLoop.points
    .map((p) => {
      const s = projectToScreen(p.x, 0.02, p.z, vp);
      return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
    })
    .join(' ');
  const roadSvg = `<polygon points="${roadPts}" fill="none" stroke="${theme.road}" stroke-width="${(1.1 * vp.scale).toFixed(1)}" stroke-linejoin="round"/>`;

  let bridgesSvg = '';
  for (const b of sceneModel.bridges) {
    const hw = (b.orientation === 'x' ? b.length : b.width) / 2;
    const hd = (b.orientation === 'z' ? b.length : b.width) / 2;
    bridgesSvg += `<polygon points="${quadPoints(b.x - hw, b.z - hd, b.x + hw, b.z + hd, 0.08, vp)}" fill="${theme.bridge}" stroke="${theme.accentCyan}" stroke-width="0.9"/>`;
  }

  const sortedPlots = [...sceneModel.plots].sort((a, b) => a.isoDepth - b.isoDepth);
  let plotsSvg = '';
  for (const plot of sortedPlots) {
    if (plot.isEmpty) {
      const padPts = quadPoints(plot.worldX - 0.42, plot.worldZ - 0.42, plot.worldX + 0.42, plot.worldZ + 0.42, 0.02, vp);
      const center = projectToScreen(plot.worldX, 0.14, plot.worldZ, vp);
      plotsSvg += `<g><title>${plot.day.date}: 0 contributions</title><polygon points="${padPts}" fill="${theme.emptyPlot}"/><circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="1.25" fill="${theme.emptyMarker}" opacity="0.45"/></g>`;
    } else {
      plotsSvg += drawPlotBuilding(plot, vp, theme.levels[plot.day.level]);
    }
  }

  const bgSvg = `${islandsSvg}${roadSvg}${bridgesSvg}${plotsSvg}`;
  return { bgSvg, vp, theme };
}

export function renderPursuitOverlayAt(
  sceneModel: CitySceneModel,
  mode: ThemeMode,
  tSec: number,
  vp: IsoViewport,
  width: number,
  height: number,
  includeEmptyState = false
): string {
  const theme = ISO_THEMES[mode];
  const data = sceneModel.sourceData;
  const level = pursuitLevelAt(tSec);
  const units = unitsAt(tSec, sceneModel);
  const firing = firingEventsAt(tSec, sceneModel);
  const speech = speechAt(tSec);
  const sl = searchlightAt(tSec, sceneModel.pursuitLoop);

  let dynamic = '';

  if (includeEmptyState) {
    const schedule = theftScheduleFor(sceneModel.plots, sceneModel.pursuitLoop);
    for (const plot of sceneModel.emptyContributionDays) {
      const st = markerStateAt(plot.day.date, tSec, schedule);
      if (st === 'stealing') {
        const c = projectToScreen(plot.worldX, 0.3, plot.worldZ, vp);
        dynamic += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.2" fill="#EF3340" opacity="0.85"/>`;
      }
    }
  }

  // Searchlight if helicopter active
  const searchHeli = units.find((u) => u.hasSearchlight);
  if (searchHeli) {
    const hs = projectToScreen(searchHeli.x, searchHeli.y, searchHeli.z, vp);
    const ls = projectToScreen(sl.targetX, 0.05, sl.targetZ, vp);
    dynamic += `<ellipse cx="${ls.x.toFixed(1)}" cy="${ls.y.toFixed(1)}" rx="${(sl.radius * vp.scale * 0.72).toFixed(1)}" ry="${(sl.radius * vp.scale * 0.4).toFixed(1)}" fill="${sl.locked ? '#EF3340' : '#BAE6FD'}" fill-opacity="${sl.locked ? '0.32' : '0.22'}" stroke="${sl.locked ? '#EF3340' : '#00E5FF'}" stroke-width="1.1"/>`;
    dynamic += `<line x1="${hs.x.toFixed(1)}" y1="${hs.y.toFixed(1)}" x2="${ls.x.toFixed(1)}" y2="${ls.y.toFixed(1)}" stroke="${sl.locked ? '#EF3340' : '#BAE6FD'}" stroke-opacity="0.24" stroke-width="10"/>`;
  }

  // Render 3D vehicle models sorted by isometric depth
  const sortedUnits = [...units].sort((a, b) => a.x + a.z - (b.x + b.z));
  for (const u of sortedUnits) {
    dynamic += renderIsoModel(VEHICLE_MODELS[u.kind], u, vp);
  }

  // Tracers & road dust puffs (never hitting active buildings)
  for (const ev of firing) {
    const o = projectToScreen(ev.originX, ev.originY, ev.originZ, vp);
    const tg = projectToScreen(ev.targetX, ev.targetY, ev.targetZ, vp);
    dynamic += `<line x1="${o.x.toFixed(1)}" y1="${o.y.toFixed(1)}" x2="${tg.x.toFixed(1)}" y2="${tg.y.toFixed(1)}" stroke="${ev.color}" stroke-width="2" stroke-dasharray="6 3"/>`;
    dynamic += `<circle cx="${tg.x.toFixed(1)}" cy="${tg.y.toFixed(1)}" r="5" fill="#CBD5E1" fill-opacity="0.55"/>`;
  }

  const stars = '★'.repeat(level) + '☆'.repeat(5 - level);
  const hud = `
  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <text x="22" y="30" font-size="15" font-weight="700" fill="${theme.textPrimary}">Contribution Activity · @${data.username}</text>
    <text x="22" y="47" font-size="11.5" fill="${theme.textMuted}">${data.actualContributionCount.toLocaleString()} contributions · ${data.activeDays} active days · ${data.emptyContributionDaysCount} empty days</text>
    <rect x="${width - 196}" y="14" width="176" height="36" rx="8" fill="#11131A" fill-opacity="0.9" stroke="#1F2433"/>
    <text x="${width - 108}" y="29" text-anchor="middle" font-size="9.5" font-weight="700" fill="#EF3340">PURSUIT LEVEL</text>
    <text x="${width - 108}" y="44" text-anchor="middle" font-size="13" fill="#FDE047">${stars}</text>
    ${speech ? `<rect x="${width / 2 - 150}" y="${height - 52}" width="300" height="24" rx="12" fill="#11131A" fill-opacity="0.92" stroke="#00E5FF" stroke-opacity="0.6"/><text x="${width / 2}" y="${height - 36}" text-anchor="middle" font-size="11" font-weight="600" fill="#F5F5F5">Level ${speech.level}: "${speech.line}"</text>` : ''}
    <text x="22" y="${height - 12}" font-size="10.5" fill="${theme.textMuted}">Visual effect only. Contribution data unchanged.</text>
    <text x="${width - 22}" y="${height - 12}" text-anchor="end" font-size="10.5" fill="${theme.textMuted}">${sceneModel.totalWeeks} weeks · Source: GitHub · Updated ${data.lastContributionDate}</text>
  </g>`;

  return `${dynamic}${hud}`;
}

export function renderCitySvg(
  sceneModel: CitySceneModel,
  mode: ThemeMode,
  options: { smil?: boolean; timeSec?: number; width?: number; height?: number } = {}
): string {
  const width = options.width ?? 960;
  const height = options.height ?? 460;
  const useSmil = options.smil ?? true;
  const timeSec = options.timeSec ?? 22.0; // Default static frame shows L3 (tank + cruisers + heli)

  const { bgSvg, vp, theme } = renderStaticCityLayer(sceneModel, mode, width, height);

  if (!useSmil) {
    const overlay = renderPursuitOverlayAt(sceneModel, mode, timeSec, vp, width, height, true);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Contribution Activity for ${sceneModel.sourceData.username}">
  <defs>
    <linearGradient id="sky-${mode}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBottom}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="url(#sky-${mode})" stroke="${theme.cardBorder}" stroke-width="1.5"/>
  ${bgSvg}
  ${overlay}
</svg>`;
  }

  // SMIL animated mode: static scene + SMIL-animated Thief Car, Police Cruisers, Tank, Helicopters + 3x Chase-Cam Inset
  const samples = 25;
  const thiefOffsets = Array.from({ length: samples + 1 }, (_, i) => {
    const t = (i / samples) * LOOP_SECONDS;
    const p0 = thiefPoseAt(0, sceneModel.pursuitLoop);
    const pt = thiefPoseAt(t, sceneModel.pursuitLoop);
    const s0 = projectToScreen(p0.x, 0.02, p0.z, vp);
    const st = projectToScreen(pt.x, 0.02, pt.z, vp);
    return `${(st.x - s0.x).toFixed(1)} ${(st.y - s0.y).toFixed(1)}`;
  }).join(';');

  const keyTimes = Array.from({ length: samples + 1 }, (_, i) => (i / samples).toFixed(3)).join(';');
  const overlayStatic = renderPursuitOverlayAt(sceneModel, mode, 30.0, vp, width, height, false);

  // Nested <svg> Chase-Cam Inset (3x zoom following thief via SMIL viewBox)
  const camW = 240;
  const camH = 135;
  const viewBoxes = Array.from({ length: samples + 1 }, (_, i) => {
    const t = (i / samples) * LOOP_SECONDS;
    const pt = thiefPoseAt(t, sceneModel.pursuitLoop);
    const st = projectToScreen(pt.x, 0.2, pt.z, vp);
    return `${(st.x - camW / 2).toFixed(1)} ${(st.y - camH / 2).toFixed(1)} ${camW} ${camH}`;
  }).join(';');
  const initThief = projectToScreen(
    thiefPoseAt(0, sceneModel.pursuitLoop).x,
    0.2,
    thiefPoseAt(0, sceneModel.pursuitLoop).z,
    vp
  );

  const thiefInitModel = renderIsoModel(
    VEHICLE_MODELS.thief,
    { ...thiefPoseAt(0, sceneModel.pursuitLoop) },
    vp
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Contribution Activity for ${sceneModel.sourceData.username}">
  <defs>
    <linearGradient id="sky-${mode}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBottom}"/>
    </linearGradient>
    <clipPath id="chase-clip"><rect x="20" y="64" width="186" height="106" rx="8"/></clipPath>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="url(#sky-${mode})" stroke="${theme.cardBorder}" stroke-width="1.5"/>
  ${bgSvg}
  ${overlayStatic}
  <g>
    ${thiefInitModel}
    <animateTransform attributeName="transform" type="translate" values="${thiefOffsets}" keyTimes="${keyTimes}" dur="${LOOP_SECONDS}s" repeatCount="indefinite"/>
  </g>
  <!-- Picture-in-Picture Chase Cam (3x zoom) -->
  <g clip-path="url(#chase-clip)">
    <rect x="20" y="64" width="186" height="106" fill="${theme.bgTop}"/>
    <svg x="20" y="64" width="186" height="106" viewBox="${(initThief.x - camW / 2).toFixed(1)} ${(initThief.y - camH / 2).toFixed(1)} ${camW} ${camH}">
      <animate attributeName="viewBox" values="${viewBoxes}" keyTimes="${keyTimes}" dur="${LOOP_SECONDS}s" repeatCount="indefinite"/>
      ${bgSvg}
      <g>
        ${thiefInitModel}
        <animateTransform attributeName="transform" type="translate" values="${thiefOffsets}" keyTimes="${keyTimes}" dur="${LOOP_SECONDS}s" repeatCount="indefinite"/>
      </g>
    </svg>
  </g>
  <rect x="20" y="64" width="186" height="106" rx="8" fill="none" stroke="${theme.accentCrimson}" stroke-width="1.4"/>
  <text x="28" y="78" font-family="ui-sans-serif, system-ui, sans-serif" font-size="9.5" font-weight="700" fill="${theme.accentCyan}">CHASE CAM · 3X</text>
</svg>`;
}
