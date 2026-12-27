/* Launches the harness and exposes user-level actions. All state changes go through the app's own handlers. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import config, { client } from './vite.capture.config.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const { createServer } = await import(pathToFileURL(path.join(client, 'node_modules/vite/dist/node/index.js')).href);
import { chromium } from 'playwright';

export const W = 1600, H = 900;
export const MEDIA = process.env.MEDIA || path.resolve(here, '../assets/footage');

/** Peaks as the desktop app computes them: min/max per bucket over 8 kHz mono PCM. */
const pcm = new Map();
function peaks({ videoPath, startTime, duration, numPeaks }) {
  const f = path.join(MEDIA, path.basename(videoPath));
  if (!pcm.has(f)) { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); pcm.set(f, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))); }
  const x = pcm.get(f), out = [];
  for (let i = 0; i < numPeaks; i++) {
    let a = Math.floor((startTime + duration * i / numPeaks) * 8000), b = Math.max(a + 1, Math.floor((startTime + duration * (i + 1) / numPeaks) * 8000)), lo = 0, hi = 0;
    for (; a < b && a < x.length; a++) { const v = x[a] ?? 0; if (v < lo) lo = v; if (v > hi) hi = v; }
    out.push({ min: lo, max: hi });
  }
  return out;
}
/** Same filter graph as mosaic_args() in client/src-tauri/src/multicam.rs, software engine. */
function mosaic({ angles, duration, fps }) {
  const cols = Math.ceil(Math.sqrt(angles.length)), w = Math.floor(1280 / cols / 2) * 2, h = Math.floor(720 / cols / 2) * 2;
  const name = `mosaic-${angles.length}-${angles.map((a) => a.start.toFixed(3)).join('_').slice(0, 60)}-${duration}.mp4`, out = path.join(MEDIA, '.proxies', name);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const g = angles.map((_, i) => `[${i}:v:0]setpts=PTS-STARTPTS,fps=${fps},scale=${w}:${h}:flags=fast_bilinear:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v${i}]`).join(';')
      + ';' + angles.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${angles.length}:layout=${angles.map((_, i) => `${i % cols * w}_${Math.floor(i / cols) * h}`).join('|')}:fill=black:shortest=1[out]`;
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...angles.flatMap((a) => ['-ss', String(a.start), '-i', path.join(MEDIA, path.basename(a.path))]), '-filter_complex', g, '-map', '[out]', '-t', String(duration), '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '14', '-g', '1', '-movflags', '+faststart', out]);
    if (r.status) throw Error(String(r.stderr));
  }
  return `C:/Users/demo/.proxies/${name}`;
}
/** Audio extraction: the desktop app writes a WAV next to its cache and serves it back. */
function extract({ videoPath }) {
  const base = path.basename(videoPath).replace(/\.\w+$/, '') + '.wav', out = path.join(MEDIA, '.proxies', base);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!fs.existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(MEDIA, path.basename(videoPath)), '-vn', '-ac', '1', '-ar', '22050', out]);
  return { file_path: 'C:/Users/demo/.proxies/' + base, filename: base, duration: probe({ videoPath }) };
}
const probe = ({ videoPath }) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(MEDIA, path.basename(videoPath))]).toString();
const locate = (p) => [path.join(MEDIA, path.basename(p)), path.join(MEDIA, '.proxies', path.basename(p))].find((f) => fs.existsSync(f));
const dataUrl = ({ filePath }) => `data:audio/wav;base64,${fs.readFileSync(locate(filePath)).toString('base64')}`;
const native = { read_file_as_data_url: dataUrl, probe_video_duration: probe, extract_audio_to_file: extract, get_video_metadata: (a) => ({ duration: probe(a) }), extract_audio_peaks_for_range: peaks, generate_multicam_proxy: mosaic };

export async function launch({ dsf = 2.4, width = W, height = H, delayMosaic = 0 } = {}) {
  process.chdir(client); // Tailwind scans from the client root, as in `yarn dev`
  const media = http.createServer((q, r) => {
    const n = decodeURIComponent(q.url.split('/').pop().split('?')[0]); let f = path.join(MEDIA, n); if (!fs.existsSync(f)) f = path.join(MEDIA, '.proxies', n);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    const size = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : size - 1;
    r.writeHead(m ? 206 : 200, { 'content-type': f.endsWith('.wav') ? 'audio/wav' : f.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4', 'accept-ranges': 'bytes', 'content-length': b - a + 1, ...(m ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}) });
    fs.createReadStream(f, { start: a, end: b }).pipe(r);
  }); await new Promise((r) => media.listen(0, '127.0.0.1', r));
  const server = await createServer({ ...config, server: { ...config.server, port: 1400 + Math.floor(Math.random() * 400), proxy: { '/media': `http://127.0.0.1:${media.address().port}` } } });
  await server.listen();
  const browser = await chromium.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ['--no-sandbox', '--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars=false', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dsf });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' || process.env.VERBOSE) console.log(m.type(), m.text().slice(0, 220)); });
  await page.exposeFunction('__native', async (cmd, a) => { if (cmd === 'generate_multicam_proxy' && delayMosaic) await new Promise((r) => setTimeout(r, delayMosaic)); if (native[cmd]) return native[cmd](a); console.log('native?', cmd); throw 'Unavailable in capture'; });
  await page.addInitScript({ path: path.join(here, 'boundary.js') });
  await page.goto(`http://127.0.0.1:${server.config.server.port}/capture.html`, { timeout: 240000 });
  await page.waitForFunction(() => window.editor && document.querySelector('nav[aria-label="Editor panels"]'), null, { timeout: 240000 });
  await page.evaluate(() => document.fonts.ready);
  const ed = new Driver(page); ed.close = async () => { await browser.close(); await server.close(); media.close(); };
  return ed;
}
export class Driver {
  constructor(page) { this.page = page; this.frames = 0; }
  /** Import sources the way the media manager holds them after a native import. */
  importMedia(list) {
    return this.page.evaluate(async (list) => {
      const assets = [];
      for (const m of list) {
        const blob = await (await fetch('/media/' + m.file)).blob();
        assets.push({ id: m.id, name: m.name, type: m.type, duration: m.duration, width: m.width, height: m.height, fps: 30, file: new File([blob], m.file, { type: blob.type }), url: URL.createObjectURL(blob), filePath: 'C:/Users/demo/Videos/' + m.file, isHydrated: true, thumbnailUrl: m.thumb && URL.createObjectURL(await (await fetch('/media/' + m.thumb)).blob()) });
      }
      editor.media.setAssets({ assets });
    }, list);
  }
  tab(label) { return this.page.locator('nav[aria-label="Editor panels"] button').nth(label === 'Multicam' ? 1 : 0).click(); }
  text(t) { return this.page.getByText(t, { exact: true }); }
  hold() { return this.page.evaluate(() => __clock.hold()); }
  /** Force-settle every decoder on the current editor time. */
  settle() {
    return this.page.evaluate(async () => {
      if (!editor.__exact) { // paint exact frames rather than whatever the realtime cache holds
        editor.__exact = true; const o = editor.renderer.renderPreviewToTarget.bind(editor.renderer);
        editor.renderer.renderPreviewToTarget = (a) => { a.renderer.framePolicy = 'exact-preview'; editor.__paint = { ...a, signal: undefined }; return Promise.resolve(); };
        editor.__draw = o;
      }
      const s = editor.timeline.getTracks().find((t) => t.multicam)?.multicam, now = editor.playback.getCurrentTime(), jobs = [];
      const src = s ? [...s.angles, ...(s.master ? [s.master] : [])] : [], origin = s ? Math.max(...src.map((a) => -a.offset)) : 0;
      const urls = new Map((s?.angles ?? []).map((a) => [editor.media.getAssets().find((x) => x.id === a.id)?.url, origin + a.offset]));
      for (const v of document.querySelectorAll('video')) {
        const start = urls.has(v.src) ? urls.get(v.src) : v.src.includes('mosaic-') ? -Math.floor(now / 6) * 6 : null;
        if (start === null || !v.readyState || v.classList.contains('invisible')) continue;
        const want = Math.min(v.duration - .02, Math.max(0, Math.floor((now + start) * 30 + 1e-4) / 30 + .008));
        v.pause(); if (Math.abs(v.currentTime - want) > .002) jobs.push(new Promise((r) => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 1500); v.currentTime = want; }));
      }
      await Promise.all(jobs);
      const tree = editor.renderer.getRenderTree(), c = editor.getLivePreviewCanvas();
      if (tree && c && editor.__paint) { const fr = Math.floor(now * 30 + 1e-4) / 30, key = fr + '|' + (tree.__k ??= Math.random()); if (editor.__key !== key || editor.__cv !== c) { await editor.__draw({ renderer: editor.__paint.renderer, targetCanvas: c, renderTree: tree, time: Math.min(fr, tree.duration - 1 / 30) }); editor.__key = key; editor.__cv = c; } }
      await __clock.raf(); await __clock.raf();
    });
  }
  async step(ms) { await this.page.evaluate((ms) => __clock.step(ms), ms); await this.settle(); }
  async shot(file, opt = {}) { await this.page.screenshot({ path: file, type: file.endsWith('png') ? 'png' : 'jpeg', ...(file.endsWith('png') ? {} : { quality: 95 }), animations: 'allow', caret: 'hide', ...opt }); }
}
