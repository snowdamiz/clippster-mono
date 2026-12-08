import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { composeMusic } from '../lib/music.mjs';
import { evaluateVideo, scorecardMarkdown } from '../lib/eval.mjs';
import { runFfmpeg } from '../lib/video-frames.mjs';

async function make(dir, name, args) {
  const file = path.join(dir, name);
  const { code, stderr } = await runFfmpeg(['-v', 'error', '-y', ...args, file]);
  assert.equal(code, 0, stderr);
  return file;
}

test('flags a washed-out stretch and a long still, and finds the cut', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'eval-'));
  try {
    const file = await make(dir, 'bad.mp4', [
      '-f', 'lavfi', '-i', "mandelbrot=size=320x180:rate=30,trim=duration=3,eq=brightness=0.75:contrast=0.2:enable='between(t,1,1.6)'",
      '-f', 'lavfi', '-i', 'color=c=0x204060:size=320x180:rate=30:d=4',
      '-filter_complex', '[0][1]concat=n=2:v=1,format=yuv420p', '-c:v', 'libx264',
    ]);
    const card = await evaluateVideo({ path: file, target: { duration: 7 } });
    const codes = card.findings.map((f) => f.code);
    assert.ok(codes.includes('washout'), JSON.stringify(card.findings));
    assert.ok(codes.includes('static'));
    assert.ok(codes.includes('no-audio'));
    assert.ok(card.pacing.cutTimes.some((t) => Math.abs(t - 3) < 0.05), String(card.pacing.cutTimes));
    assert.ok(card.score < 80);
    assert.match(scorecardMarkdown([card]), /\[error\] washout/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('measures loudness and how many cuts land on the music beat', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'eval-'));
  try {
    const score = { bpm: 120, key: 'A minor', style: 'house', ending: 'stop', hits: [],
      sections: [{ bars: 4, energy: 'high', chords: ['Am', 'F', 'C', 'G'] }] };
    const { path: music } = await composeMusic({ projectDir: dir, score, name: 'm' });
    // Dark and light shots alternate exactly every two beats (1 s) at 120 BPM.
    const colors = Array.from({ length: 8 }, (_, i) => (i % 2 ? '0xC8C8C8' : '0x202020'));
    const inputs = colors.flatMap((c) => ['-f', 'lavfi', '-i', `color=c=${c}:size=320x180:rate=30:d=1`]);
    const file = await make(dir, 'beat.mp4', [
      ...inputs, '-i', music,
      '-filter_complex', `${colors.map((_, i) => `[${i}:v]`).join('')}concat=n=${colors.length}:v=1,format=yuv420p[v]`,
      '-map', '[v]', '-map', `${colors.length}:a`, '-shortest', '-c:v', 'libx264', '-c:a', 'aac',
    ]);
    const card = await evaluateVideo({ path: file });
    assert.ok(card.audio.lufs > -30 && card.audio.lufs < -5, String(card.audio.lufs));
    assert.ok(card.beatSync, 'beat grid detected');
    assert.ok(Math.abs(card.beatSync.bpm - 120) < 2, String(card.beatSync.bpm));
    assert.ok(card.beatSync.onBeat >= 0.8, JSON.stringify(card.beatSync));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
