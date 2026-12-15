import { Resvg } from '@resvg/resvg-js';
import gifenc from 'gifenc';
import type { CitySceneModel } from '../types.ts';

const { GIFEncoder, quantize, applyPalette } = gifenc;

function renderFishFrameSvg(
  sceneModel: CitySceneModel,
  frameIndex: number,
  totalFrames: number
): string {
  const width = 760;
  const height = 240;
  const data = sceneModel.sourceData;

  const sampleWindow = sceneModel.plots.slice(-28);
  const emptyPlotsInWindow = sampleWindow.filter((p) => p.isEmpty);

  const progress = frameIndex / Math.max(1, totalFrames - 1);
  const fishX = 48 + progress * (width - 110);
  const fishY = 148 + Math.sin(progress * Math.PI * 4) * 7;
  const tailWag = Math.sin(progress * Math.PI * 10) * 6;

  let eatenSoFar = 0;
  let isChomping = false;

  const plotsSvg = sampleWindow
    .map((plot, idx) => {
      const px = 48 + idx * 24.5;
      if (!plot.isEmpty) {
        const bh = Math.min(70, 8 + plot.buildingHeight * 12);
        const color =
          plot.day.level >= 3 ? '#EF3340' : plot.day.level === 2 ? '#8B5CF6' : '#00E5FF';
        return `<rect x="${px - 7}" y="${112 - bh}" width="14" height="${bh}" rx="2" fill="${color}" opacity="0.9"/>`;
      }

      const eaten = fishX >= px + 4;
      if (eaten) eatenSoFar++;
      if (Math.abs(fishX - px) < 15) isChomping = true;

      if (eaten) {
        return `<circle cx="${px}" cy="148" r="3" fill="#00E5FF" opacity="0.3"/>`;
      }
      return `
        <circle cx="${px}" cy="148" r="7.5" fill="#00E5FF" opacity="0.18"/>
        <polygon points="${px},141 ${px + 6},148 ${px},155 ${px - 6},148" fill="#00E5FF"/>
      `;
    })
    .join('\n    ');

  const scaledEaten =
    emptyPlotsInWindow.length > 0
      ? Math.round((eatenSoFar / emptyPlotsInWindow.length) * data.emptyContributionDaysCount)
      : data.emptyContributionDaysCount;

  const jawAngle = isChomping ? 24 : 4;

  const bubbles = [1, 2, 3]
    .map((b) => {
      const bx = fishX - 24 - b * 14;
      const by = fishY - b * 7 - Math.sin(progress * 12 + b) * 4;
      return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${4 - b * 0.7}" fill="#00E5FF" opacity="0.78"/>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="14" fill="#08090D" stroke="#1F2433" stroke-width="1.5"/>
  <rect x="24" y="116" width="${width - 48}" height="74" rx="10" fill="#11131A" stroke="#00E5FF" stroke-opacity="0.25"/>
  <line x1="24" y1="116" x2="${width - 24}" y2="116" stroke="#00E5FF" stroke-width="1.4" stroke-opacity="0.5"/>

  <g>
    ${plotsSvg}
  </g>

  ${bubbles}

  <!-- Robotic Crimson & Obsidian Koi/Piranha -->
  <g transform="translate(${fishX.toFixed(1)}, ${fishY.toFixed(1)})">
    <polygon points="-16,0 -32,${-10 + tailWag} -27,0 -32,${10 + tailWag}" fill="#EF3340"/>
    <rect x="-18" y="-11" width="34" height="22" rx="8" fill="#11131A" stroke="#EF3340" stroke-width="2"/>
    <rect x="-12" y="-8" width="22" height="6" rx="2" fill="#EF3340"/>
    <line x1="-10" y1="2" x2="8" y2="2" stroke="#00E5FF" stroke-width="2"/>
    <polygon points="-4,-11 4,-19 7,-11" fill="#8B5CF6"/>
    <rect x="8" y="-6" width="5" height="5" rx="1" fill="#00E5FF"/>
    <g transform="rotate(${jawAngle}, 12, 4)">
      <path d="M 10,2 L 20,5 L 10,8 Z" fill="#EF3340"/>
    </g>
  </g>

  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <text x="28" y="34" font-size="13.5" font-weight="700" fill="#EF3340">$ fish --patrol · Robotic Koi</text>
    <rect x="${width - 236}" y="16" width="208" height="28" rx="8" fill="#11131A" stroke="#1F2433"/>
    <text x="${width - 132}" y="34" text-anchor="middle" font-size="11.5" font-weight="700" fill="#00E5FF">Empty Days Eaten: ${scaledEaten} / ${data.emptyContributionDaysCount}</text>
    <text x="28" y="216" font-size="11" fill="#A1A1AA">@${data.username} · Consumes zero-contribution markers only · Active buildings preserved</text>
  </g>
</svg>`;
}

export function generateFishGif(sceneModel: CitySceneModel, totalFrames = 26): Uint8Array {
  const encoder = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const svg = renderFishFrameSvg(sceneModel, i, totalFrames);
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 760 },
    });
    const rendered = resvg.render();
    const rgba = rendered.pixels;

    const palette = quantize(rgba, 128);
    const index = applyPalette(rgba, palette);
    encoder.writeFrame(index, rendered.width, rendered.height, {
      palette,
      delay: 95,
      repeat: 0,
    });
  }

  encoder.finish();
  return encoder.bytes();
}
