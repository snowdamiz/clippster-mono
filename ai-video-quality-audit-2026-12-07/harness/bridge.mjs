// Staging bridge: stands in for the Tauri backend so the real Vue components can run in a browser.
// - /hf      : real Hyperframes sidecar ops (workspace, serve, render) from client/src-tauri/sidecars/hyperframes-renderer
// - /invoke  : the handful of native commands the AI video pages call, answered with ffprobe/ffmpeg on real files
// - /file    : serves local files (stands in for Tauri's asset protocol / convertFileSrc)
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

process.env.CLIPPSTER_FONTS_DIR ??= '/home/claude/clip/client/public/fonts';
process.env.HYPERFRAMES_NO_TELEMETRY = '1';
process.env.DO_NOT_TRACK = '1';
process.env.PUPPETEER_EXECUTABLE_PATH ??= '/usr/bin/google-chrome';
process.env.HYPERFRAMES_BROWSER_PATH ??= '/usr/bin/google-chrome';

const SIDE = '/home/claude/clip/sidecar/lib';
const workspace = await import(`${SIDE}/workspace.mjs`);
const server = await import(`${SIDE}/server.mjs`);
const { render } = await import(`${SIDE}/render.mjs`);
const cli = await import(`${SIDE}/cli.mjs`);

const WORK = process.env.STAGE_WORK || '/home/claude/out/work';
// The demo account's Windows Videos folder, mapped to the real output folder (and back in results).
const SHOWN = 'C:\\Users\\nova\\Videos\\';
const REAL = path.join(WORK, 'Videos') + '/';
const toReal = (v) => (typeof v === 'string' && v.startsWith(SHOWN) ? REAL + v.slice(SHOWN.length) : v);
const toShown = (v) => (typeof v === 'string' && v.startsWith(REAL) ? SHOWN + v.slice(REAL.length) : v);
const log = fs.createWriteStream(path.join(WORK, 'bridge-log.ndjson'), { flags: 'a' });
const note = (entry) => log.write(JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');

const hf = {
  initWorkspace: (p) => workspace.initWorkspace(p),
  linkMedia: (p) => workspace.linkMedia(p),
  writeFile: (p) => workspace.writeFile(p),
  readFile: (p) => workspace.readFile(p),
  deleteFile: (p) => workspace.deleteFile(p),
  listFiles: (p) => workspace.listFiles(p),
  serve: (p) => server.serve(p),
  render: (p, ctx) => render(p, ctx),
  lint: (p, ctx) => cli.lint(p, ctx),
  check: (p, ctx) => cli.check(p, ctx),
  snapshot: (p, ctx) => cli.snapshot(p, ctx),
};

function probe(file) {
  const out = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]).toString());
  const video = out.streams.find((s) => s.codec_type === 'video');
  const audio = out.streams.find((s) => s.codec_type === 'audio');
  const ext = path.extname(file).toLowerCase();
  const photo = ['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext);
  const hash = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex');
  return {
    kind: photo ? 'photo' : video ? 'video' : 'audio',
    duration: photo ? 0 : Number(out.format.duration || 0),
    width: video?.width ?? 0,
    height: video?.height ?? 0,
    hasAudio: !!audio,
    contentHash: hash,
  };
}

const commands = {
  hyperframes_workspace_dir: ({ sessionId }) => path.join(WORK, `hf-session-${sessionId}`),
  inspect_ai_media: ({ path: file }) => probe(file),
  generate_thumbnail_at_timestamp: ({ videoPath, timestampSeconds, outputFilename }) => {
    const out = path.join(WORK, 'thumbs', `${outputFilename}.jpg`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(timestampSeconds), '-i', videoPath, '-frames:v', '1', '-vf', 'scale=480:-2', out]);
    return out;
  },
  encode_image_for_ai: ({ path: file, maxDimension }) => {
    const out = path.join(WORK, 'thumbs', `${path.basename(file)}.${maxDimension}.jpg`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', `scale=${maxDimension}:-2`, out]);
    return fs.readFileSync(out).toString('base64');
  },
  extract_audio_peaks_for_range: () => [],
  get_platform: () => 'windows',
};

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
}

async function body(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const MIME = { '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

http.createServer(async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') return res.end();
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/invoke') {
      const { cmd, args: rawArgs } = await body(req);
      const args = Object.fromEntries(Object.entries(rawArgs || {}).map(([k, v]) => [k, toReal(v)]));
      note({ kind: 'invoke', cmd, args: cmd === 'hyperframes_request' ? undefined : args });
      const handler = commands[cmd];
      if (!handler) throw new Error(`Not staged: ${cmd}`);
      const data = await handler(args || {});
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ ok: true, data }));
    }
    if (url.pathname === '/hf') {
      const { id, op, ...raw } = await body(req);
      const params = { ...raw, outputPath: toReal(raw.outputPath) };
      note({ kind: 'hyperframes', op, path: params.path, outputPath: params.outputPath });
      res.setHeader('Content-Type', 'application/x-ndjson');
      const send = (m) => res.write(JSON.stringify(m) + '\n');
      const handler = hf[op];
      if (!handler) {
        send({ id, type: 'error', error: `Unknown op: ${op}` });
        return res.end();
      }
      const ctx = { signal: new AbortController().signal, onProgress: (progress, stage, message) => send({ id, type: 'progress', progress, stage, message }) };
      try {
        const data = await handler(params, ctx);
        if (data && data.outputPath) data.outputPath = toShown(data.outputPath);
        note({ kind: 'hyperframes-result', op, data: op === 'readFile' ? undefined : data });
        send({ id, type: 'result', data });
      } catch (error) {
        note({ kind: 'hyperframes-error', op, error: error.message });
        send({ id, type: 'error', error: error.message });
      }
      return res.end();
    }
    if (url.pathname === '/file') {
      const file = url.searchParams.get('path');
      const stat = await fsp.stat(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size });
      return fs.createReadStream(file).pipe(res);
    }
    res.statusCode = 404;
    res.end('not found');
  } catch (error) {
    note({ kind: 'error', path: url.pathname, error: error.message });
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: error.message }));
  }
}).listen(7777, '127.0.0.1', () => console.log('bridge on 7777'));
