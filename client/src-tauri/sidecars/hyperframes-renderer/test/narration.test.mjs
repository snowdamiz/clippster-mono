import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { narrate, pronounce, ensureNarration } from '../lib/narration.mjs';
import { runFfmpeg } from '../lib/video-frames.mjs';
import { reviewExport } from '../lib/render.mjs';

test('pronunciation and local synthesis guards', async () => {
  assert.equal(pronounce('A+B A+B', 'A+B=test'), 'test test');
  await assert.rejects(narrate({ voice: 'unknown', lines: ['X'] }), /available voice/);
  await assert.rejects(narrate({ voice: 'af_heart', speed: 3, lines: ['X'] }), /settings/);
});

test('import, cache, preview, render and verify a timed voice track', async (t) => {
  const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), 'voice-test-'));
  t.after(() => fs.rm(projectDir, { recursive: true, force: true }));
  const upload = path.join(projectDir, 'take.wav');
  const sound = await runFfmpeg([
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'anoisesrc=duration=2:color=pink:amplitude=0.4',
    upload,
  ]);
  assert.equal(sound.code, 0, sound.stderr);
  const args = { projectDir, voice: 'upload', lines: [''], upload };
  const [file] = await narrate(args);
  assert.equal(file.duration, 2);
  const verify = (cues) => ensureNarration({ projectDir, settings: { voice: 'upload' }, cues });
  await verify([file]);
  await assert.rejects(verify([{ ...file, src: '../gone.wav' }]), /Invalid/);
  await assert.rejects(verify([{ ...file, src: 'assets/voice/' + '0'.repeat(64) + '.wav' }]), /recording is missing/);
  const [preview] = await narrate({ ...args, preview: true });
  assert.equal(file.src, preview.src);
  assert.equal(Buffer.from(preview.wav, 'base64').subarray(0, 4).toString(), 'RIFF');
  const output = path.join(projectDir, 'example.mp4');
  const video = await runFfmpeg([
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=320x180:rate=30:d=2',
    '-i',
    path.join(projectDir, file.src),
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    output,
  ]);
  assert.equal(video.code, 0, video.stderr);
  const target = { width: 320, height: 180, fps: 30, duration: 2, voice: true };
  assert.ok((await reviewExport(output, target)).audio.lufs > -60);
  await assert.rejects(reviewExport(output, { ...target, duration: 3 }), /differ/);
});
