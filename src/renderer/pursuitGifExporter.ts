import { Resvg } from '@resvg/resvg-js';
import gifenc from 'gifenc';
import { LOOP_SECONDS } from '../pursuit/timeline.ts';
import type { CitySceneModel } from '../types.ts';
import { renderPursuitOverlayAt, renderStaticCityLayer } from './svgCityExporter.ts';

const { GIFEncoder, quantize, applyPalette } = gifenc;

function alphaComposite(base: Uint8Array, overlay: Uint8Array): Uint8Array {
  const out = new Uint8Array(base);
  for (let i = 0; i < out.length; i += 4) {
    const a = overlay[i + 3] / 255;
    if (a <= 0) continue;
    if (a >= 0.999) {
      out[i] = overlay[i];
      out[i + 1] = overlay[i + 1];
      out[i + 2] = overlay[i + 2];
      out[i + 3] = 255;
    } else {
      const inv = 1 - a;
      out[i] = Math.round(overlay[i] * a + out[i] * inv);
      out[i + 1] = Math.round(overlay[i + 1] * a + out[i + 1] * inv);
      out[i + 2] = Math.round(overlay[i + 2] * a + out[i + 2] * inv);
      out[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Renders the full 5-level escalation GIF at 720px wide, 10 fps (or a sub-range if split)
 * using static-background compositing + fixed palette for speed and <5MB budget.
 */
export function generatePursuitGif(
  sceneModel: CitySceneModel,
  options: { startSec?: number; endSec?: number; fps?: number; width?: number } = {}
): Uint8Array {
  const width = options.width ?? 720;
  const height = Math.round((460 / 960) * width); // 345px
  const fps = options.fps ?? 10;
  const startSec = options.startSec ?? 0;
  const endSec = options.endSec ?? LOOP_SECONDS;
  const totalFrames = Math.max(2, Math.round((endSec - startSec) * fps));
  const delayMs = Math.round(1000 / fps);

  const { bgSvg, vp, theme } = renderStaticCityLayer(sceneModel, 'night', width, height);
  const baseFullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" rx="14" fill="${theme.bgTop}"/>
    ${bgSvg}
  </svg>`;
  const basePixels = new Resvg(baseFullSvg, { fitTo: { mode: 'width', value: width } }).render().pixels;

  const encoder = GIFEncoder();
  let fixedPalette: number[][] | null = null;

  for (let i = 0; i < totalFrames; i++) {
    const tSec = startSec + (i / totalFrames) * (endSec - startSec);
    const overlayInner = renderPursuitOverlayAt(sceneModel, 'night', tSec, vp, width, height, true);
    const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${overlayInner}</svg>`;
    const overlayPixels = new Resvg(overlaySvg, { fitTo: { mode: 'width', value: width } }).render().pixels;

    const frameRgba = alphaComposite(basePixels, overlayPixels);
    if (!fixedPalette) {
      fixedPalette = quantize(frameRgba, 48);
    }
    const index = applyPalette(frameRgba, fixedPalette);
    encoder.writeFrame(index, width, height, {
      palette: fixedPalette,
      delay: delayMs,
      repeat: 0,
    });
  }

  encoder.finish();
  return encoder.bytes();
}
