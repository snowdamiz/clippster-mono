import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runFfmpeg } from './video-frames.mjs';
import { resolveInside } from './workspace.mjs';

const model = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const voices = new Set(['af_heart', 'af_bella', 'am_michael', 'am_adam', 'bf_emma', 'bm_george']);
let engine;
async function load() {
  const [{ env }, { KokoroTTS }] = await Promise.all([import('@huggingface/transformers'), import('kokoro-js')]);
  env.cacheDir = path.join(os.homedir(), '.cache', 'clippster', 'tts');
  return KokoroTTS.from_pretrained(model, { dtype: 'q8', device: 'cpu' });
}

async function speak(text, voice, speed) {
  engine ??= load().catch((e) => {
    engine = undefined;
    throw new Error(
      'Could not load the local voice model. Connect to the internet for the first download. ' + e.message
    );
  });
  const tts = await engine;
  const result = await tts.generate(text, { voice, speed });
  return Buffer.from(result.toWav());
}

// Serial inference keeps memory bounded. Identical lines survive retries and edits.
let queue = Promise.resolve();
function serial(fn) {
  const task = queue.then(fn);
  queue = task.catch(() => {});
  return task;
}
export function pronounce(line, rules = '') {
  for (const row of rules.split(/\r?\n/)) {
    const [from, to] = row.split('=').map((x) => x.trim());
    if (from && to) {
      line = line.replaceAll(from, () => to);
      if (line.length > 500) throw Error('Shorten the narration after pronunciation replacements.');
    }
  }
  return line.trim();
}

export async function narrate(
  { projectDir, lines, voice, speed = 1, pronunciation = '', preview = false, upload },
  { signal, onProgress } = {}
) {
  const imported = voice === 'upload';
  if (!imported && !voices.has(voice)) throw Error('Choose an available voice.');
  if (
    !Number.isFinite(speed) ||
    speed < 0.7 ||
    speed > 1.4 ||
    typeof pronunciation !== 'string' ||
    pronunciation.length > 2000
  )
    throw Error('Invalid voice settings.');
  if (!Array.isArray(lines) || lines.length > 120 || !lines.length || (imported && lines.length !== 1))
    throw Error('Invalid narration length.');
  const folder = resolveInside(projectDir, 'assets/voice');
  await fs.mkdir(folder, { recursive: true });
  const results = [];
  for (const [i, line] of lines.entries()) {
    signal?.throwIfAborted();
    if (typeof line !== 'string' || line.length > 500) throw Error('Use at most 500 characters per voice line.');
    const text = pronounce(line, pronunciation);
    if (!imported && !text) {
      results.push(null);
      continue;
    }
    let source;
    if (imported) {
      if (!/\.(wav|flac|m4a|mp3|ogg|aac)$/i.test(upload)) throw Error('Choose an audio file.');
      const stat = await fs.stat(upload);
      if (!stat.isFile() || stat.size > 300 * 1024 * 1024) throw Error('Choose a recording under 300 MB.');
      source = [upload, stat.mtimeMs, stat.size];
    }
    const key = createHash('sha256')
      .update(JSON.stringify([model, voice, speed, text, source]))
      .digest('hex');
    const src = 'assets/voice/' + key + '.wav';
    const dest = resolveInside(projectDir, src);
    const clip = await serial(async () => {
      signal?.throwIfAborted();
      let stat = await fs.stat(dest).catch(() => null);
      if (!stat) {
        const tmp = path.join(folder, randomUUID() + '.wav');
        try {
          const args = ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-i'];
          if (!imported) await fs.writeFile(tmp, await speak(text, voice, speed));
          signal?.throwIfAborted();
          const out = tmp + '.pcm.wav';
          try {
            const result = await runFfmpeg(
              [
                ...args,
                imported ? upload : tmp,
                '-vn',
                '-map',
                '0:a:0',
                '-ar',
                '48000',
                '-ac',
                '1',
                '-t',
                '3601',
                '-c:a',
                'pcm_s16le',
                '-fflags',
                '+bitexact',
                '-map_metadata',
                '-1',
                out,
              ],
              { signal }
            );
            if (result.code !== 0) throw Error('Could not decode the narration. ' + result.stderr.slice(-180));
            stat = await fs.stat(out);
            if (stat.size <= 44 || stat.size > 3600 * 96000 + 44)
              throw Error('Narration must contain audio and fit within one hour.');
            await fs.rename(out, dest);
          } finally {
            await fs.rm(out, { force: true });
          }
        } finally {
          await fs.rm(tmp, { force: true });
        }
      }
      const duration = (stat.size - 44) / 96000;
      return {
        src,
        duration,
        ...(preview && duration <= 60 ? { wav: (await fs.readFile(dest)).toString('base64') } : {}),
      };
    });
    results.push(clip);
    onProgress?.((i + 1) / lines.length, 'narration', 'Voicing scene ' + (i + 1));
  }
  return results;
}

// Validate immutable sources before opening or rendering a project on another device.
export async function ensureNarration({ projectDir, settings, cues }, ctx = {}) {
  if (!Array.isArray(cues) || cues.length > 120) throw Error('Invalid voice timeline.');
  for (const cue of cues) {
    if (!/^assets\/voice\/[a-f0-9]{64}\.wav$/.test(cue.src)) throw Error('Invalid voice asset.');
    const file = resolveInside(projectDir, cue.src);
    const stat = await fs.stat(file).catch(() => null);
    if (stat && stat.size === Math.round(cue.duration * 96000) + 44) continue;
    if (settings.voice === 'upload')
      throw Error('The original recording is missing. Choose it again in Edit voiceover.');
    const [restored] = await narrate(
      {
        projectDir,
        voice: settings.voice,
        speed: settings.speed,
        pronunciation: settings.pronunciation,
        lines: [cue.text],
      },
      ctx
    );
    if (restored?.src !== cue.src || restored.duration !== cue.duration)
      throw Error('Regenerate the voiceover in Edit voiceover to restore this project.');
  }
  return { ready: true };
}
