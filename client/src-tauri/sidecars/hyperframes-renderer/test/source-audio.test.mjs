import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { measureAudio } from '../lib/eval.mjs';
import { restoreSourceAudio } from '../lib/source-audio.mjs';
import { runFfmpeg, probeVideo } from '../lib/video-frames.mjs';

async function ffmpeg(...args) {
  const result = await runFfmpeg(['-v', 'error', ...args]);
  assert.equal(result.code, 0, result.stderr);
  return result.stdout;
}

for (const [channels, rate] of [[1, 44100], [2, 48000]]) {
  test(`keeps source AAC packets, decoded samples and duration (${channels}ch, ${rate} Hz)`, async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'source-audio-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    await fs.mkdir(path.join(dir, 'assets/media'), { recursive: true });
    const relative = 'assets/media/m1-source.mp4';
    const source = path.join(dir, relative);
    const video = path.join(dir, 'render.mp4');
    const output = path.join(dir, 'master.mp4');
    const settings = { duration: 2, fps: 30 };
    await ffmpeg('-f', 'lavfi', '-i', 'color=black:s=160x90:r=24:d=2', '-f', 'lavfi', '-i',
      `sine=frequency=550:sample_rate=${rate}:d=2`, '-af', 'volume=0.05',
      '-ac', String(channels), '-c:a', 'aac', source);
    await ffmpeg('-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:d=2', '-f', 'lavfi',
      '-i', 'anullsrc=d=2', '-c:a', 'aac', video);
    await assert.rejects(restoreSourceAudio(dir, '../outside.mp4', video, output, settings), /Invalid linked/);
    await assert.rejects(restoreSourceAudio(dir, relative, video, output, { ...settings, duration: 1 }), /duration changed/);
    assert.equal(await restoreSourceAudio(dir, relative, video, output, settings), true);
    assert.deepEqual(await probeVideo(output), await probeVideo(video));
    const pcm = file => ffmpeg('-i', file, '-map', '0:a:0', '-f', 's16le', '-');
    assert.deepEqual(await pcm(output), await pcm(source));
  });
}

test('encodes an incompatible PCM source without using the rendered mix', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'source-pcm-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, 'assets/media'), { recursive: true });
  const relative = 'assets/media/m1.mov';
  const source = path.join(dir, relative);
  const video = path.join(dir, 'picture.mp4');
  const output = path.join(dir, 'master.mp4');
  await ffmpeg('-f', 'lavfi', '-i', 'color=black:s=160x90:r=30:d=2', '-f', 'lavfi', '-i',
    'sine=frequency=550:sample_rate=44100:d=2', '-af', 'volume=0.05', '-c:a', 'pcm_s16le', source);
  await ffmpeg('-i', source, '-an', '-c:v', 'copy', video);
  assert.equal(await restoreSourceAudio(dir, relative, video, output, { duration: 2, fps: 30 }), false);
  const result = await probeVideo(output);
  assert.equal(result.duration, 2);
  assert.equal(result.hasAudio, true);
  const before = await measureAudio(source);
  const after = await measureAudio(output);
  assert.ok(before.lufs < -30 && Math.abs(before.lufs - after.lufs) < 0.5);
});
