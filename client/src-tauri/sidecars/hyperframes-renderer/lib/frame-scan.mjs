import { inflateSync } from 'node:zlib';
import puppeteer from 'puppeteer-core';
import { runCli } from './cli.mjs';
import { serve } from './server.mjs';

const SCAN_WIDTH = 96;
const THUMB_W = 16;
const THUMB_H = 9;
const MAX_TIMES = 600;

/**
 * Seek the served project to each time and measure a tiny screenshot: mean and spread of luma,
 * plus a 16×9 luma thumbnail so the caller can tell frozen stretches from motion. Cheap enough to
 * run on every `check`: frames are captured at about 96 px wide.
 */
export async function scanFrames({ projectDir, times, width = 1920, height = 1080, executablePath }, { signal } = {}) {
  if (!Array.isArray(times) || !times.length) return { samples: [] };
  const at = times.filter((t) => Number.isFinite(t) && t >= 0).slice(0, MAX_TIMES);
  const browserPath = executablePath || process.env.PUPPETEER_EXECUTABLE_PATH || (await locateBrowser(signal));
  const { url } = await serve({ projectDir });
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  });
  const onAbort = () => void browser.close();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
    await page.waitForFunction(() => window.__playerReady && window.__player?.getDuration() > 0, { timeout: 20_000 });
    await page.evaluate(async () => {
      window.__player.enableRenderMode?.();
      await document.fonts?.ready;
      await Promise.all(
        [...document.images].filter((img) => !img.complete).map((img) => new Promise((done) => {
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        }))
      );
    });
    const samples = [];
    const scale = SCAN_WIDTH / width;
    for (const time of at) {
      signal?.throwIfAborted();
      await page.evaluate(async (t) => {
        await window.__player.renderSeek(t);
        await window.__hfWaitForSeekCompletion?.();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }, time);
      const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height, scale } });
      samples.push({ time, ...lumaStats(decodePng(Buffer.from(png))) });
    }
    return { samples };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    await browser.close();
  }
}

async function locateBrowser(signal) {
  const located = await runCli(['browser', 'path'], { signal });
  if (located.code !== 0) throw new Error('The local rendering browser is unavailable');
  return located.stdout.trim().split(/\r?\n/).pop();
}

/** Mean and standard deviation of luma (0–255) and a 16×9 luma thumbnail. */
export function lumaStats({ width, height, channels, pixels }) {
  const luma = new Float64Array(width * height);
  let sum = 0;
  for (let i = 0; i < width * height; i++) {
    const p = i * channels;
    const y = 0.2126 * pixels[p] + 0.7152 * pixels[p + 1] + 0.0722 * pixels[p + 2];
    luma[i] = y;
    sum += y;
  }
  const mean = sum / luma.length;
  let variance = 0;
  for (const y of luma) variance += (y - mean) ** 2;
  const thumb = [];
  for (let ty = 0; ty < THUMB_H; ty++) {
    for (let tx = 0; tx < THUMB_W; tx++) {
      let cell = 0;
      let count = 0;
      for (let y = Math.floor((ty * height) / THUMB_H); y < Math.floor(((ty + 1) * height) / THUMB_H); y++) {
        for (let x = Math.floor((tx * width) / THUMB_W); x < Math.floor(((tx + 1) * width) / THUMB_W); x++) {
          cell += luma[y * width + x];
          count++;
        }
      }
      thumb.push(Math.round(count ? cell / count : 0));
    }
  }
  return { mean: round1(mean), std: round1(Math.sqrt(variance / luma.length)), thumb };
}

const round1 = (value) => Math.round(value * 10) / 10;

/** Minimal PNG decoder for the 8-bit RGB/RGBA screenshots Chrome produces. */
export function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw new Error('Not a PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0) throw new Error('Unsupported PNG');
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    offset += length + 12;
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!channels) throw new Error('Unsupported PNG color type');
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? pixels[y * stride + x - channels] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      let value = row[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[y * stride + x] = value & 0xff;
    }
  }
  return { width, height, channels, pixels };
}
