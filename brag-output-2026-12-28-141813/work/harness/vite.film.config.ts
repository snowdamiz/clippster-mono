import { defineConfig } from 'vite'; import vue from '@vitejs/plugin-vue'; import fs from 'fs'; import path from 'path'; import { resolve } from './vite.config';
const WORK = '/home/claude/work';
const body = (req: any) => new Promise<Buffer>((r) => { const c: Buffer[] = []; req.on('data', (d: Buffer) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
export default defineConfig({ plugins: [vue(), { name: 'film', configureServer(s) { s.middlewares.use(async (req: any, res: any, next: any) => {
  if (req.url === '/__film/write') { const b = await body(req); fs.writeFileSync(WORK + '/export.zip', b); res.end('{}'); return; }
  if (req.url === '/__film/recording') { const b = await body(req); fs.writeFileSync(WORK + '/studio-take.webm', b); res.end(JSON.stringify({ filePath: 'C:\\Users\\nova\\Videos\\studio-take.webm', duration: 6, width: 1920, height: 1080, frameRate: 30, fileSize: b.length, codec: 'vp9' })); return; }
  if (req.url?.startsWith('/feed/')) { const f = path.join(WORK, 'feeds', req.url.slice(6).split('?')[0]); if (fs.existsSync(f)) { res.end(fs.readFileSync(f)); return; } }
  next(); }); } }], resolve: { alias: resolve.alias }, server: { port: 1420, strictPort: true, hmr: false, fs: { strict: false } } });
