import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { LOOP_SECONDS } from '../src/pursuit/timeline.ts';

function runProcess(cmd: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const proc = spawn(cmd, args, { cwd, stdio: 'inherit', shell: false });
    proc.on('exit', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`${cmd} exited with code ${code}`));
    });
    proc.on('error', reject);
  });
}

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main(): Promise<void> {
  const cwd = process.cwd();
  const distDir = resolve(cwd, 'dist');
  if (!existsSync(distDir)) {
    throw new Error('dist/ not found. Run "npm run build" before capture.');
  }

  const framesDir = resolve(cwd, 'output/.capture-frames');
  const outputDir = resolve(cwd, 'output');
  await rm(framesDir, { recursive: true, force: true });
  await mkdir(framesDir, { recursive: true });
  await mkdir(outputDir, { recursive: true });

  const port = 4189;
  const previewProc = spawn(
    process.execPath,
    [resolve(cwd, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd, stdio: ['ignore', 'pipe', 'inherit'] }
  );

  try {
    const url = `http://127.0.0.1:${port}/?quality=low`;
    await waitForServer(url, 30000);

    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    try {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => typeof window.__renderFrame === 'function', { timeout: 15000 });

      // Keep clean cinematic frame without interactive HUD clutter
      await page.addStyleTag({
        content: '.hud-top, .hud-stats, .hud-hint, .caption-banner { display: none !important; }',
      });

      const fps = 10;
      const durationSec = 10; // 100 frames covering the full 50s L1-L5 loop
      const totalFrames = fps * durationSec;

      console.log(`[capture] Rendering ${totalFrames} WebGL frames at 960x540...`);
      for (let i = 0; i < totalFrames; i++) {
        const t = (i / totalFrames) * LOOP_SECONDS;
        await page.evaluate((timeSec) => {
          window.__renderFrame?.(timeSec, 'cinematic');
        }, t);

        const frameName = `frame_${String(i).padStart(4, '0')}.png`;
        await page.screenshot({ path: resolve(framesDir, frameName), animations: 'disabled', timeout: 60000 });
        if ((i + 1) % 25 === 0) {
          console.log(`[capture] Rendered ${i + 1}/${totalFrames} frames`);
        }
      }
    } finally {
      await browser.close();
    }

    // Poster from mid-chase Level 3/4
    await copyFile(resolve(framesDir, 'frame_0096.png'), resolve(outputDir, 'pursuit-poster.png'));

    // Animated WebP (primary)
    console.log('[capture] Encoding output/pursuit-hero.webp...');
    await runProcess(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '16',
        '-i',
        resolve(framesDir, 'frame_%04d.png'),
        '-vcodec',
        'libwebp',
        '-lossless',
        '0',
        '-compression_level',
        '4',
        '-q:v',
        '72',
        '-loop',
        '0',
        resolve(outputDir, 'pursuit-hero.webp'),
      ],
      cwd
    );

    // Optimized GIF fallback (palettegen + paletteuse, <= 8MB)
    console.log('[capture] Encoding output/pursuit.gif...');
    const palettePath = resolve(framesDir, 'palette.png');
    await runProcess(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '16',
        '-i',
        resolve(framesDir, 'frame_%04d.png'),
        '-vf',
        'fps=10,scale=560:-1:flags=lanczos,palettegen=max_colors=96:stats_mode=diff',
        palettePath,
      ],
      cwd
    );
    await runProcess(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '16',
        '-i',
        resolve(framesDir, 'frame_%04d.png'),
        '-i',
        palettePath,
        '-lavfi',
        'fps=10,scale=560:-1:flags=lanczos [x]; [x][1:v] paletteuse=dither=none',
        '-loop',
        '0',
        resolve(outputDir, 'pursuit.gif'),
      ],
      cwd
    );

    console.log('[capture] Completed pursuit-hero.webp, pursuit.gif, and pursuit-poster.png.');
  } finally {
    previewProc.kill();
    await rm(framesDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[capture] Fatal error:', err);
  process.exitCode = 1;
});
