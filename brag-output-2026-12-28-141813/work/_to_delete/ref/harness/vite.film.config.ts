/**
 * Film harness for the Recording studio. Serves the REAL client source (pages, components,
 * composables, styles, icons). Nothing in src/ is replaced: Tauri IPC is mocked in
 * src/film/main.ts and forwarded here, where
 *   plugin:sql|*            -> a real SQLite db (node:sqlite) - the app's own SQL runs against it
 *   studio_save_recording   -> writes the real MediaRecorder bytes to disk, then parses metadata with
 *                              the same `ffmpeg -i` + "Duration:" parsing as storage.rs:get_video_metadata
 *   generate_thumbnail      -> the same ffmpeg args as storage.rs:generate_thumbnail
 * Not part of the shipped app.
 */
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';
import fs from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import { resolve as baseResolve } from './vite.config';
import { DatabaseSync } from 'node:sqlite';

const WORK = path.resolve(__dirname, '../..');
const CAP = process.env.FILM_CAPTURE_DIR || path.join(WORK, 'capture');
const MEDIA = path.join(WORK, 'media');
fs.mkdirSync(CAP, { recursive: true });

const dbFile = path.join(CAP, 'film.sqlite');
if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
const db = new DatabaseSync(dbFile);
const sqlLog = fs.createWriteStream(path.join(CAP, 'sql.log'), { flags: 'w' });

function norm(v: unknown) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v as any;
}

function runSql(cmd: string, query: string, values: unknown[] = [], depth = 0): any {
  const q = query.replace(/\$(\d+)/g, '?$1');
  try {
    const st = db.prepare(q);
    if (cmd === 'select') return st.all(...values.map(norm));
    const r = st.run(...values.map(norm));
    return [Number(r.changes), Number(r.lastInsertRowid)];
  } catch (e: any) {
    const msg = String(e?.message || e);
    if (depth > 30) throw e;
    let m = msg.match(/no such table: (\w+)/);
    if (m) {
      if (cmd === 'select') return [];
      const ins = q.match(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+(\w+)\s*\(([^)]*)\)/i);
      if (ins) {
        db.exec(`CREATE TABLE IF NOT EXISTS ${ins[1]} (${ins[2].split(',').map((c) => c.trim()).join(', ')})`);
        sqlLog.write(`-- auto-created table ${ins[1]}\n`);
        return runSql(cmd, query, values, depth + 1);
      }
      return cmd === 'select' ? [] : [0, 0];
    }
    m = msg.match(/(?:has no column named|no such column:) (\w+)/);
    if (m) {
      const t = q.match(/(?:INTO|UPDATE|FROM)\s+(\w+)/i);
      if (t) {
        try { db.exec(`ALTER TABLE ${t[1]} ADD COLUMN ${m[1]}`); } catch { return cmd === 'select' ? [] : [0, 0]; }
        sqlLog.write(`-- auto-added column ${t[1]}.${m[1]}\n`);
        return runSql(cmd, query, values, depth + 1);
      }
    }
    sqlLog.write(`-- ERROR ${msg}\n`);
    return cmd === 'select' ? [] : [0, 0];
  }
}

const WIN_APPDATA = 'C:\\Users\\demo\\AppData\\Roaming\\com.openworth.clippster';
const base = (p: string) => p.split(/[\\/]/).pop() || p;
const local = (p: string) => {
  const b = base(p);
  for (const dir of [CAP, path.join(CAP, 'thumbnails'), MEDIA]) if (fs.existsSync(path.join(dir, b))) return path.join(dir, b);
  return null;
};

/** Same parsing as client/src-tauri/src/storage.rs get_video_metadata */
function ffmpegMetadata(file: string) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-i', file], { encoding: 'utf8' });
  let duration: number | null = null, width: number | null = null, height: number | null = null;
  for (const line of (r.stderr || '').split('\n')) {
    if (line.includes('Duration:')) {
      const part = line.split('Duration:')[1]?.split(',')[0]?.trim() ?? '';
      const parts = part.split(':');
      if (parts.length >= 3) {
        const [h, m, s] = parts.map(Number);
        if ([h, m, s].every((n) => !Number.isNaN(n))) duration = h * 3600 + m * 60 + s;
      }
    }
    if (line.includes('Video:') && line.includes('x')) {
      const mm = line.match(/(\d{2,5})x(\d{2,5})/);
      if (mm) { width = +mm[1]; height = +mm[2]; }
    }
  }
  return { duration: duration ?? 0, width: width ?? 0, height: height ?? 0, raw: r.stderr };
}

function body(req: any): Promise<Buffer> {
  return new Promise((res) => { const c: Buffer[] = []; req.on('data', (d: Buffer) => c.push(d)); req.on('end', () => res(Buffer.concat(c))); });
}

function filmBridge(): Plugin {
  return {
    name: 'film-ipc-bridge',
    configureServer(server) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const url = (req.url || '').split('?')[0];
        const send = (o: unknown) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
        if (url === '/__film/sql') {
          const { cmd, query, values } = JSON.parse((await body(req)).toString());
          sqlLog.write(`${cmd.toUpperCase()} ${query.replace(/\s+/g, ' ')} :: ${JSON.stringify(values ?? [])}\n`);
          return send(runSql(cmd, query, values ?? []));
        }
        if (url === '/__film/save') {
          const buf = await body(req);
          const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
          const name = `studio_${stamp}.webm`; // recorder.rs save_recording_bytes naming
          const file = path.join(CAP, name);
          fs.writeFileSync(file, buf);
          const meta = ffmpegMetadata(file);
          fs.writeFileSync(path.join(CAP, name + '.ffmpeg-i.txt'), meta.raw);
          return send({ filePath: `${WIN_APPDATA}\\studio_recordings\\${name}`, local: file, duration: meta.duration,
            width: meta.width, height: meta.height, fileSize: buf.length });
        }
        if (url === '/__film/thumb') {
          const { videoPath } = JSON.parse((await body(req)).toString());
          const src = local(videoPath);
          if (!src) { res.statusCode = 404; return send({ error: 'Video file does not exist' }); }
          const stem = base(videoPath).replace(/\.[^.]+$/, '');
          const parent = videoPath.split(/[\\/]/).slice(-2, -1)[0] || 'unknown';
          const tn = `${parent}_${stem}_thumb.jpg`;
          fs.mkdirSync(path.join(CAP, 'thumbnails'), { recursive: true });
          // storage.rs generate_thumbnail args (minus -hwaccel auto)
          execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-ss', '00:00:01', '-i', src, '-vframes', '1', '-vf', 'scale=320:-1', '-y', path.join(CAP, 'thumbnails', tn)]);
          return send({ path: `${WIN_APPDATA}\\thumbnails\\${tn}` });
        }
        if (url === '/__film/dataurl') {
          const { filePath } = JSON.parse((await body(req)).toString());
          const f = local(filePath);
          if (!f) { res.statusCode = 404; return send({ error: 'missing' }); }
          const ext = path.extname(f).slice(1).replace('jpg', 'jpeg');
          return send({ url: `data:image/${ext};base64,${fs.readFileSync(f).toString('base64')}` });
        }
        if (url.startsWith('/media/')) {
          const f = local(decodeURIComponent(url.slice(7)));
          if (f) {
            const ext = path.extname(f).toLowerCase();
            const type = ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.webm': 'video/webm', '.mp4': 'video/mp4' } as any)[ext] || 'application/octet-stream';
            const stat = fs.statSync(f);
            const range = req.headers.range as string | undefined;
            res.setHeader('content-type', type);
            res.setHeader('accept-ranges', 'bytes');
            if (range) {
              const [s, e] = range.replace('bytes=', '').split('-');
              const start = +s, end = e ? +e : stat.size - 1;
              res.statusCode = 206;
              res.setHeader('content-range', `bytes ${start}-${end}/${stat.size}`);
              res.setHeader('content-length', end - start + 1);
              return fs.createReadStream(f, { start, end }).pipe(res);
            }
            res.setHeader('content-length', stat.size);
            return fs.createReadStream(f).pipe(res);
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [filmBridge(), vue()],
  resolve: baseResolve,
  server: { port: 5199, strictPort: true, host: '127.0.0.1' },
  optimizeDeps: { exclude: ['@mediapipe-wasm'] },
});
