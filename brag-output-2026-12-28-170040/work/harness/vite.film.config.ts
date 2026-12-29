import { defineConfig } from 'vite'; import vue from '@vitejs/plugin-vue'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { resolve } from './vite.config';
// Demo harness server: a local stand-in for the desktop sidecar's file operations. It never contacts a backend.
const WORK = '/home/claude/work', WS = WORK + '/ws/7', LIVE = process.env.FILM_LIVE === '1';
const body = (req: any) => new Promise<Buffer>((r) => { const c: Buffer[] = []; req.on('data', (d: Buffer) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
const MIME: any = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/webm', '.webm': 'video/webm', '.svg': 'image/svg+xml', '.wav': 'audio/wav' };
const send = (req: any, res: any, f: string) => { if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { res.statusCode = 404; res.end(); return; }
  const n = fs.statSync(f).size; res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Accept-Ranges', 'bytes'); res.setHeader('Cache-Control', 'no-store');
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || ''); if (m) { const a = +m[1], b = m[2] ? +m[2] : n - 1; res.statusCode = 206; res.setHeader('Content-Range', `bytes ${a}-${b}/${n}`); res.setHeader('Content-Length', b - a + 1); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  else { res.setHeader('Content-Length', n); fs.createReadStream(f).pipe(res); } };
const walk = (d: string, b = d): string[] => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(d + '/' + e.name, b) : [path.relative(b, d + '/' + e.name)]) : [];
function sidecar(q: any): any {
  const f = q.path ? path.join(WS, q.path) : '';
  switch (q.op) {
    case 'initWorkspace': { fs.mkdirSync(WS + '/assets/fonts', { recursive: true }); fs.mkdirSync(WS + '/assets/media', { recursive: true }); fs.copyFileSync(WORK + '/node_modules/gsap/dist/gsap.min.js', WS + '/assets/gsap.min.js');
      const fonts = fs.readdirSync(WORK + '/ws/fonts'); fonts.forEach((x) => fs.copyFileSync(WORK + '/ws/fonts/' + x, WS + '/assets/fonts/' + x)); return { gsapSrc: 'assets/gsap.min.js', fonts: fonts.map((x) => 'assets/fonts/' + x) }; }
    case 'linkMedia': return { linked: q.items.map((i: any) => { const n = path.win32.basename(i.path); const src = `assets/media/${i.id}.mp4`; const from = WORK + '/ws/media/' + (LIVE ? n.replace('.mp4', '.webm') : n); if (fs.existsSync(from)) { fs.rmSync(path.join(WS, src), { force: true }); fs.symlinkSync(from, path.join(WS, src)); } return { id: i.id, src }; }) };
    case 'writeFile': fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, q.content); return { path: q.path, bytes: q.content.length };
    case 'readFile': return { content: fs.readFileSync(f, 'utf8') };
    case 'deleteFile': fs.rmSync(f, { force: true }); return {};
    case 'listFiles': return { files: walk(WS).filter((x) => x.endsWith('.html')) };
    case 'serve': return { url: '/ws/7/index.html' };
    case 'check': { const s = { ok: true, errorCount: 0, warningCount: 0, findings: [] }; return { ok: true, lint: s, runtime: s, layout: s, contrast: s }; }
    case 'snapshot': return { outDir: q.outDir, files: q.times.map((t: number, i: number) => `${q.outDir}/frame-${i}-${t}.jpg`) };
    case 'scanFrames': return { samples: [] };
    case 'screenActivity': return { screen: false, stillShare: 0, fps: 30, start: 0, duration: 10, events: [], cursor: [], counts: {} };
    case 'ensureBrowser': return { path: 'local' };
    case 'render': return { outputPath: q.outputPath, bytes: 21000000, duration: null, warnings: [] };
    default: throw Error('op ' + q.op);
  } }
const policy = () => { const s = fs.readFileSync(WORK + '/src2/server/lib/clippster_server/ai/video_generation_policy.ex', 'utf8'); const n = (k: string) => +new RegExp(`"${k}" => (\\d+)`).exec(/@credit_costs %\{[^}]*\}/.exec(s)![0])![1], v = (k: string) => +new RegExp(`@${k} ([\\d_]+)`).exec(s)![1].replace(/_/g, '');
  return { credits: { generate: n('generate'), revise: n('revise'), reference: n('reference') }, max_output_seconds: v('max_output_seconds'), max_label_calls: v('max_label_calls'), max_reference_chunks: v('max_reference_chunks') }; };
export default defineConfig({ cacheDir: WORK + '/.vite-' + (LIVE ? 'live' : 'film'), plugins: [vue(), { name: 'film', configureServer(s) { s.middlewares.use(async (req: any, res: any, next: any) => {
  const u = decodeURIComponent((req.url || '').split('?')[0]);
  if (u === '/__hf') { try { res.end(JSON.stringify(sidecar(JSON.parse((await body(req)).toString())))); } catch (e) { res.statusCode = 500; res.end(String(e)); } return; }
  if (u === '/__policy') return res.end(JSON.stringify(policy()));
  if (u === '/__ver') { const h = (f: string) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex'); const now = h(WS + '/index.html'); const v = ['v1', 'v2', 'v3'].find((x) => fs.existsSync(`${WORK}/ws/${x}/index.html`) && h(`${WORK}/ws/${x}/index.html`) === now); return res.end(JSON.stringify(v ?? null)); }
  if (u.startsWith('/__comp/')) return send(req, res, WORK + '/ws/comp/' + u.slice(8));
  if (u.startsWith('/media/')) return send(req, res, WORK + '/ws/media/' + u.slice(7));
  if (u.startsWith('/frames/')) return send(req, res, WORK + '/ws/frames/' + u.slice(8));
  if (u.startsWith('/video/')) return send(req, res, WORK + '/ws/media/master.webm');
  if (u === '/__runtime.js') return send(req, res, WORK + '/node_modules/hyperframes/dist/hyperframe.runtime.iife.js');
  if (LIVE && u === '/ws/7/index.html') { res.setHeader('Content-Type', 'text/html'); return res.end(fs.readFileSync(WORK + u, 'utf8').replace('</body>', () => '<script src="/__runtime.js"></script></body>')); }
  if (u.startsWith('/ws/')) return send(req, res, WORK + u);
  next(); }); } }], resolve: { alias: LIVE ? resolve.alias : [...Object.entries(resolve.alias as any).map(([find, replacement]) => ({ find, replacement })), { find: /^@hyperframes\/player$/, replacement: WORK + '/repo/client/src/film/player.ts' }] as any }, server: { port: LIVE ? 1421 : 1420, strictPort: true, hmr: false, fs: { strict: false } } });
