import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { measureAudio } from '../lib/eval.mjs';
import { normalizeLoudness } from '../lib/render.mjs';
import { probeVideo, runFfmpeg } from '../lib/video-frames.mjs';

test('lifts a quiet export to about -14 LUFS and leaves a well-levelled one alone', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'loud-'));
  try {
    const make = async (name, volume) => {
      const file = path.join(dir, name);
      const { code, stderr } = await runFfmpeg(['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:d=4', '-f', 'lavfi', '-i', 'anoisesrc=d=4:color=pink:amplitude=0.5', '-af', `volume=${volume}dB`, '-shortest', '-c:v', 'libx264', '-c:a', 'aac', file]);
      assert.equal(code, 0, stderr);
      return file;
    };
    const quiet = await make('quiet.mp4', -12);
    const before = (await measureAudio(quiet)).lufs;
    assert.ok(before < -25, String(before));
    const result = await normalizeLoudness(quiet);
    assert.equal(result.changed, true);
    assert.ok(Math.abs(result.lufs - -14) < 1.5, JSON.stringify(result));
    assert.equal((await probeVideo(quiet)).width, 320);

    const fine = await make('fine.mp4', 0);
    const level = (await measureAudio(fine)).lufs;
    if (level >= -18 && level <= -10) assert.equal((await normalizeLoudness(fine)).changed, false);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
