import { Resvg } from '@resvg/resvg-js';
import gifenc from 'gifenc';
import { LOOP_SECONDS } from '../pursuit/timeline.ts';
import type { CitySceneModel } from '../types.ts';
import { renderCitySvg } from './svgCityExporter.ts';

const { GIFEncoder, quantize, applyPalette } = gifenc;

/**
 * Renders a seamless periodic GIF (> 30 frames) directly from the shared CitySceneModel
 * and pursuit timeline.
 */
export function generatePursuitGif(sceneModel: CitySceneModel, totalFrames = 36): Uint8Array {
  const encoder = GIFEncoder();
  const width = 760;
  const height = 364;

  for (let i = 0; i < totalFrames; i++) {
    const tSec = (i / totalFrames) * LOOP_SECONDS;
    const svg = renderCitySvg(sceneModel, 'night', {
      smil: false,
      timeSec: tSec,
      width,
      height,
    });
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: width },
    });
    const rendered = resvg.render();
    const rgba = rendered.pixels;

    const palette = quantize(rgba, 96);
    const index = applyPalette(rgba, palette);
    encoder.writeFrame(index, rendered.width, rendered.height, {
      palette,
      delay: 110,
      repeat: 0,
    });
  }

  encoder.finish();
  return encoder.bytes();
}
