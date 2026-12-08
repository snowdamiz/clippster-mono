import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { SAMPLE_RATE, STYLES, composeMusic, parseChord, renderScore, scoreTiming } from '../lib/music.mjs';

const score = (style = 'synthwave') => ({
  bpm: 120,
  key: 'A minor',
  style,
  ending: 'ring',
  sections: [
    { bars: 1, energy: 'intro', chords: ['Am'] },
    { bars: 2, energy: 'high', chords: ['F', 'G'] },
  ],
  hits: [{ beat: 4, sound: 'impact' }],
});

test('parses chord names into root and intervals', () => {
  assert.deepEqual(parseChord('Am'), { root: 9, intervals: [0, 3, 7] });
  assert.deepEqual(parseChord('F#m7'), { root: 6, intervals: [0, 3, 7, 10] });
  assert.deepEqual(parseChord('Bbmaj7'), { root: 10, intervals: [0, 4, 7, 11] });
  assert.equal(parseChord('H7'), null);
});

test('renders every style to the grid length plus a tail, deterministically and below clipping', () => {
  for (const style of Object.keys(STYLES)) {
    const first = renderScore(score(style));
    assert.equal(scoreTiming(score(style)).seconds, 6);
    assert.equal(first.seconds, 8, style);
    const peak = first.left.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
    assert.ok(peak > 0.5 && peak <= 0.9, `${style} peak ${peak}`);
    const again = renderScore(score(style));
    assert.deepEqual(again.left.subarray(0, 4800), first.left.subarray(0, 4800));
  }
});

test('a stop ending ends on the grid', () => {
  const { seconds } = renderScore({ ...score(), ending: 'stop' });
  assert.equal(Math.round(seconds * 100) / 100, 6.05);
});

test('the impact lands on its beat', () => {
  const { left } = renderScore({ ...score('ambient'), sections: [{ bars: 2, energy: 'break', chords: ['Am'] }] });
  const energy = (from, to) => {
    let sum = 0;
    for (let i = Math.round(from * SAMPLE_RATE); i < Math.round(to * SAMPLE_RATE); i++) sum += left[i] ** 2;
    return sum;
  };
  assert.ok(energy(2.0, 2.05) > 4 * energy(1.95, 2.0));
});

test('writes a WAV into the project and refuses unsafe names', async () => {
  const projectDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clippster-music-'));
  try {
    const result = await composeMusic({ projectDir, score: score(), name: 'music-1' });
    assert.equal(result.path, path.join(projectDir, 'generated', 'music-1.wav'));
    assert.equal(result.gridSeconds, 6);
    const bytes = await fs.readFile(result.path);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.readUInt32LE(24), SAMPLE_RATE);
    await assert.rejects(composeMusic({ projectDir, score: score(), name: '../escape' }));
  } finally {
    await fs.rm(projectDir, { recursive: true, force: true });
  }
});

test('places sound effects and typing ticks at their times, and ducks the music', () => {
  const base = { ...score('house'), hits: [] };
  const plain = renderScore(base);
  const withFx = renderScore({ ...base, effects: [{ time: 2.0, sound: 'click' }, { time: 3, sound: 'chime' }], typing: [{ start: 4, end: 5 }], duck: [{ start: 1, end: 1.5, amount: 0.8 }] });
  // High-frequency energy (sample differences) so the kick on the same beat doesn't hide the click.
  const energy = (sig, from, to, high = false) => {
    let sum = 0;
    for (let i = Math.round(from * SAMPLE_RATE); i < Math.round(to * SAMPLE_RATE); i++) sum += (high ? sig.left[i] - sig.left[i - 1] : sig.left[i]) ** 2;
    return sum;
  };
  assert.ok(energy(withFx, 2.0, 2.03, true) > energy(plain, 2.0, 2.03, true) * 1.3, 'click adds energy right at 2 s');
  assert.ok(energy(withFx, 1.15, 1.4) < energy(plain, 1.15, 1.4) * 0.5, 'music ducked under 1–1.5 s');
  assert.deepEqual(renderScore({ ...base, effects: [{ time: 2, sound: 'pop' }] }).left, renderScore({ ...base, effects: [{ time: 2, sound: 'pop' }] }).left);
});

test('an effects-only track is quiet between effects and lays effects over a song bed', async () => {
  const fx = renderScore({ style: 'none', key: 'C major', bpm: 120, sections: [], hits: [], ending: 'stop', seconds: 4, effects: [{ time: 1, sound: 'success' }] });
  assert.equal(fx.seconds, 4.5);
  assert.ok(Math.max(...fx.left.subarray(0, SAMPLE_RATE * 0.9).map(Math.abs)) < 1e-4, 'silent before the first effect');
  assert.ok(Math.max(...fx.left.subarray(SAMPLE_RATE, SAMPLE_RATE * 1.5).map(Math.abs)) > 0.02);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bed-'));
  try {
    const { path: song } = await composeMusic({ projectDir: dir, score: score('pop'), name: 'song' });
    const { path: out, seconds } = await composeMusic({
      projectDir: dir,
      name: 'over',
      score: { style: 'none', key: 'A minor', bpm: 120, sections: [], hits: [], ending: 'stop', seconds: 5, effects: [{ time: 1, sound: 'click' }], bed: { mediaId: 'song', start: 1, path: song } },
    });
    assert.equal(seconds, 5.5);
    assert.ok((await fs.stat(out)).size > SAMPLE_RATE * 4 * 5);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
