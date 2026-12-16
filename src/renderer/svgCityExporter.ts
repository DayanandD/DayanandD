import {
  fitIsometricViewport,
  projectToScreen,
  type IsoViewport,
} from '../city/projection.ts';
import { CANAL_HALF_WIDTH } from '../city/sceneModel.ts';
import {
  helicopterPoseAt,
  LOOP_SECONDS,
  markerStateAt,
  policePoseAt,
  searchlightAt,
  theftScheduleFor,
  thiefPoseAt,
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
    road: '#475569',
    bridge: '#94A3B8',
    islandTop: '#E2E8F0',
    islandLeft: '#CBD5E1',
    islandRight: '#94A3B8',
    emptyPlot: '#BAE6FD',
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
    islandLeft: '#0E1018',
    islandRight: '#08090D',
    emptyPlot: '#0A2538',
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

function quadPoints(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
  vp: IsoViewport
): string {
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
      windows += `<line x1="${wL1.x.toFixed(1)}" y1="${wL1.y.toFixed(1)}" x2="${wL2.x.toFixed(1)}" y2="${wL2.y.toFixed(1)}" stroke="${colors.window}" stroke-width="1.2" stroke-opacity="0.88"/>`;
      windows += `<line x1="${wR1.x.toFixed(1)}" y1="${wR1.y.toFixed(1)}" x2="${wR2.x.toFixed(1)}" y2="${wR2.y.toFixed(1)}" stroke="${colors.window}" stroke-width="1.2" stroke-opacity="0.88"/>`;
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

/**
 * Renders either a static/animated SMIL SVG (smil = true) or a single deterministic frame at time tSec (smil = false).
 */
export function renderCitySvg(
  sceneModel: CitySceneModel,
  mode: ThemeMode,
  options: { smil?: boolean; timeSec?: number; width?: number; height?: number } = {}
): string {
  const width = options.width ?? 960;
  const height = options.height ?? 460;
  const useSmil = options.smil ?? true;
  const timeSec = options.timeSec ?? 3.2;

  const theme = ISO_THEMES[mode];
  const data = sceneModel.sourceData;
  const { minX, maxX, minZ, maxZ } = sceneModel.bounds;
  const vp = fitIsometricViewport(sceneModel.bounds, width, height, 5.4);

  // Water basin & 4 District Islands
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

  // Pursuit road circuit
  const roadPts = sceneModel.pursuitLoop.points
    .map((p) => {
      const s = projectToScreen(p.x, 0.02, p.z, vp);
      return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
    })
    .join(' ');
  const roadSvg = `<polygon points="${roadPts}" fill="none" stroke="${theme.road}" stroke-width="${(0.85 * vp.scale).toFixed(1)}" stroke-linejoin="round"/>`;

  // 4 Bridges spanning the Canal Cross
  let bridgesSvg = '';
  for (const b of sceneModel.bridges) {
    const hw = (b.orientation === 'x' ? b.length : b.width) / 2;
    const hd = (b.orientation === 'z' ? b.length : b.width) / 2;
    bridgesSvg += `<polygon points="${quadPoints(b.x - hw, b.z - hd, b.x + hw, b.z + hd, 0.08, vp)}" fill="${theme.bridge}" stroke="${theme.accentCyan}" stroke-width="0.9"/>`;
  }

  // Sort plots back-to-front by isometric depth
  const sortedPlots = [...sceneModel.plots].sort((a, b) => a.isoDepth - b.isoDepth);
  const theftSchedule = theftScheduleFor(sceneModel.plots, sceneModel.pursuitLoop);

  let plotsSvg = '';
  for (const plot of sortedPlots) {
    if (plot.isEmpty) {
      const padPts = quadPoints(plot.worldX - 0.42, plot.worldZ - 0.42, plot.worldX + 0.42, plot.worldZ + 0.42, 0.02, vp);
      const center = projectToScreen(plot.worldX, 0.25, plot.worldZ, vp);
      const state = markerStateAt(plot.day.date, timeSec, theftSchedule);
      const markerOpacity = state === 'robbed' ? '0.2' : '0.9';
      const markerR = state === 'stealing' ? '3.4' : '2.1';
      plotsSvg += `<g><title>${plot.day.date}: 0 contributions (empty plot)</title><polygon points="${padPts}" fill="${theme.emptyPlot}"/><circle cx="${center.x.toFixed(1)}" cy="${center.y.toFixed(1)}" r="${markerR}" fill="${theme.emptyMarker}" opacity="${markerOpacity}"/></g>`;
    } else {
      plotsSvg += drawPlotBuilding(plot, vp, theme.levels[plot.day.level]);
    }
  }

  // Pursuit Actors (SMIL animated or deterministic frame at timeSec)
  const samples = 24;
  const keyTimes = Array.from({ length: samples + 1 }, (_, i) => (i / samples).toFixed(3)).join(';');

  const buildMotion = (fn: (t: number) => { x: number; z: number; y?: number }) => {
    const vals = Array.from({ length: samples + 1 }, (_, i) => {
      const t = (i / samples) * LOOP_SECONDS;
      const pose = fn(t);
      const s = projectToScreen(pose.x, pose.y ?? 0.16, pose.z, vp);
      return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
    }).join(';');
    return vals;
  };

  let pursuitSvg = '';
  if (useSmil) {
    const thiefVals = buildMotion((t) => thiefPoseAt(t, sceneModel.pursuitLoop));
    const thiefInit = projectToScreen(thiefPoseAt(0, sceneModel.pursuitLoop).x, 0.16, thiefPoseAt(0, sceneModel.pursuitLoop).z, vp);
    pursuitSvg += `
    <g>
      <circle r="4.5" fill="#EF3340" stroke="#00E5FF" stroke-width="1.5">
        <animateMotion dur="${LOOP_SECONDS}s" repeatCount="indefinite" path="M ${thiefVals.replace(/;/g, ' L ')} Z" />
      </circle>
    </g>`;

    for (let i = 0; i < 3; i++) {
      const cVals = buildMotion((t) => policePoseAt(i, t, sceneModel.pursuitLoop));
      pursuitSvg += `
      <g>
        <circle r="3.8" fill="#0F172A" stroke="#F5F5F5" stroke-width="1.2">
          <animateMotion dur="${LOOP_SECONDS}s" repeatCount="indefinite" path="M ${cVals.replace(/;/g, ' L ')} Z" />
        </circle>
        <circle r="2.6" fill="#EF3340">
          <animateMotion dur="${LOOP_SECONDS}s" repeatCount="indefinite" path="M ${cVals.replace(/;/g, ' L ')} Z" />
          <animate attributeName="fill" values="#EF3340;#00E5FF;#EF3340" dur="0.5s" repeatCount="indefinite"/>
        </circle>
      </g>`;
    }

    const heliVals = buildMotion((t) => helicopterPoseAt(t, sceneModel.helicopterLoop));
    const lightVals = buildMotion((t) => {
      const sl = searchlightAt(t, sceneModel.pursuitLoop);
      return { x: sl.targetX, z: sl.targetZ, y: 0.05 };
    });
    const lightX = Array.from({ length: samples + 1 }, (_, i) => {
      const sl = searchlightAt((i / samples) * LOOP_SECONDS, sceneModel.pursuitLoop);
      return projectToScreen(sl.targetX, 0.05, sl.targetZ, vp).x.toFixed(1);
    }).join(';');
    const lightY = Array.from({ length: samples + 1 }, (_, i) => {
      const sl = searchlightAt((i / samples) * LOOP_SECONDS, sceneModel.pursuitLoop);
      return projectToScreen(sl.targetX, 0.05, sl.targetZ, vp).y.toFixed(1);
    }).join(';');

    pursuitSvg += `
    <ellipse cx="${thiefInit.x.toFixed(1)}" cy="${thiefInit.y.toFixed(1)}" rx="15" ry="9" fill="#BAE6FD" fill-opacity="0.28" stroke="#00E5FF" stroke-opacity="0.6" stroke-width="1">
      <animate attributeName="cx" values="${lightX}" keyTimes="${keyTimes}" dur="${LOOP_SECONDS}s" repeatCount="indefinite"/>
      <animate attributeName="cy" values="${lightY}" keyTimes="${keyTimes}" dur="${LOOP_SECONDS}s" repeatCount="indefinite"/>
    </ellipse>
    <g>
      <circle r="5" fill="#18181B" stroke="#EF3340" stroke-width="1.4">
        <animateMotion dur="${LOOP_SECONDS}s" repeatCount="indefinite" path="M ${heliVals.replace(/;/g, ' L ')} Z" />
      </circle>
      <circle r="10" fill="none" stroke="#94A3B8" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="3 2">
        <animateMotion dur="${LOOP_SECONDS}s" repeatCount="indefinite" path="M ${heliVals.replace(/;/g, ' L ')} Z" />
      </circle>
    </g>`;
    void lightVals;
  } else {
    // Deterministic frame rendering at timeSec (for pursuit.gif)
    const thief = thiefPoseAt(timeSec, sceneModel.pursuitLoop);
    const ts = projectToScreen(thief.x, 0.16, thief.z, vp);
    const light = searchlightAt(timeSec, sceneModel.pursuitLoop);
    const ls = projectToScreen(light.targetX, 0.05, light.targetZ, vp);
    const heli = helicopterPoseAt(timeSec, sceneModel.helicopterLoop);
    const hs = projectToScreen(heli.x, heli.y, heli.z, vp);

    pursuitSvg += `<ellipse cx="${ls.x.toFixed(1)}" cy="${ls.y.toFixed(1)}" rx="${(light.radius * vp.scale * 0.72).toFixed(1)}" ry="${(light.radius * vp.scale * 0.4).toFixed(1)}" fill="${light.locked ? '#EF3340' : '#BAE6FD'}" fill-opacity="${light.locked ? '0.36' : '0.24'}" stroke="${light.locked ? '#EF3340' : '#00E5FF'}" stroke-width="1.2"/>`;
    pursuitSvg += `<line x1="${hs.x.toFixed(1)}" y1="${hs.y.toFixed(1)}" x2="${ls.x.toFixed(1)}" y2="${ls.y.toFixed(1)}" stroke="${light.locked ? '#EF3340' : '#BAE6FD'}" stroke-opacity="0.28" stroke-width="10"/>`;

    // Thief car
    pursuitSvg += `<circle cx="${ts.x.toFixed(1)}" cy="${ts.y.toFixed(1)}" r="4.8" fill="#EF3340" stroke="#00E5FF" stroke-width="1.6"/>`;

    // 3 Police cruisers
    for (let i = 0; i < 3; i++) {
      const p = policePoseAt(i, timeSec, sceneModel.pursuitLoop);
      const ps = projectToScreen(p.x, 0.16, p.z, vp);
      const sirenColor = p.sirenPhase === 'red' ? '#EF3340' : '#00E5FF';
      pursuitSvg += `<circle cx="${ps.x.toFixed(1)}" cy="${ps.y.toFixed(1)}" r="4.2" fill="#0F172A" stroke="#F5F5F5" stroke-width="1.2"/>`;
      pursuitSvg += `<circle cx="${ps.x.toFixed(1)}" cy="${(ps.y - 2).toFixed(1)}" r="2.6" fill="${sirenColor}"/>`;
    }

    // Helicopter
    pursuitSvg += `<circle cx="${hs.x.toFixed(1)}" cy="${hs.y.toFixed(1)}" r="5.2" fill="#18181B" stroke="#EF3340" stroke-width="1.5"/>`;
    pursuitSvg += `<circle cx="${hs.x.toFixed(1)}" cy="${hs.y.toFixed(1)}" r="10.5" fill="none" stroke="#94A3B8" stroke-opacity="0.55" stroke-width="1.1" stroke-dasharray="3 2"/>`;

    if (light.locked) {
      pursuitSvg += `<rect x="${width - 148}" y="22" width="122" height="24" rx="6" fill="#EF3340" fill-opacity="0.22" stroke="#EF3340"/><text x="${width - 87}" y="38" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="11" font-weight="700" fill="#EF3340">TARGET LOCKED</text>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="DAYANAND.D Midnight Pursuit 3D Living City">
  <defs>
    <linearGradient id="sky-${mode}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.bgTop}"/>
      <stop offset="100%" stop-color="${theme.bgBottom}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" rx="14" fill="url(#sky-${mode})" stroke="${theme.cardBorder}" stroke-width="1.5"/>
  <g>
    ${islandsSvg}
    ${roadSvg}
    ${bridgesSvg}
    ${plotsSvg}
    ${pursuitSvg}
  </g>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="24" y="32" font-size="13.5" font-weight="700" fill="${theme.accentCrimson}">MIDNIGHT PURSUIT  ·  @${data.username}</text>
    <text x="24" y="50" font-size="11" fill="${theme.textMuted}">${data.actualContributionCount.toLocaleString()} contributions · ${data.activeDays} active · ${data.emptyContributionDaysCount} empty days</text>
    <text x="24" y="${height - 14}" font-size="10.5" fill="${theme.textMuted}">Visual effect only. Contribution data unchanged.</text>
    <text x="${width - 24}" y="${height - 14}" text-anchor="end" font-size="10.5" fill="${theme.accentCyan}">${mode === 'night' ? 'NIGHT PURSUIT' : 'DAYLIGHT GRID'} · ${sceneModel.totalWeeks}w</text>
  </g>
</svg>`;
}
