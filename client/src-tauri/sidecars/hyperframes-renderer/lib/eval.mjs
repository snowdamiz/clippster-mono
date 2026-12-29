// Quality scorecard for a finished video: whole-frame health, cuts and pacing, cut-to-beat sync,
// loudness and static stretches. Works on any exported file, needs no browser and costs nothing,
// so the same numbers can be tracked across prompt and code changes (see scripts/eval.mjs).
import { beats as detectBeats } from './beats.mjs';
import { frameDiff, frameStats, grayFrames, probeVideo, runFfmpeg } from './video-frames.mjs';

const W = 96;
const H = 54;
const round = (n, digits = 2) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** digits) / 10 ** digits);
const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** 1 − Pearson correlation between two gray frames; null when either is nearly flat. */
export function structureDistance(a, b) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  const n = a.length;
  for (let i = 0; i < n; i++) {
    sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i];
  }
  const va = saa - (sa * sa) / n;
  const vb = sbb - (sb * sb) / n;
  if (va < n || vb < n) return null;
  return 1 - (sab - (sa * sb) / n) / Math.sqrt(va * vb);
}

/**
 * Hard cuts and flash transitions. A cut is a structural jump well above the recent motion level
 * or a large brightness jump (flash, dip). Jumps within 0.25 s of a cut belong to it.
 */
export function detectCuts(frames, fps) {
  const cuts = [];
  const distances = [];
  let last = -Infinity;
  for (let i = 1; i < frames.length; i++) {
    const luma = frameDiff(frames[i - 1], frames[i]);
    const structure = structureDistance(frames[i - 1], frames[i]) ?? 0;
    const recent = distances.slice(-12).filter((value) => value > 0.01);
    const level = median(recent) ?? 0;
    distances.push(structure);
    const isCut = (structure >= 0.5 && structure >= 1.8 * level) || luma >= 40;
    if (isCut && i - last > 0.25 * fps && i > 0.25 * fps) {
      cuts.push(round(i / fps, 3));
      last = i;
    }
  }
  return cuts;
}

/** Runs of frames meeting `test` lasting at least `minSeconds`. */
function stretches(values, fps, test, minSeconds) {
  const found = [];
  let start = -1;
  for (let i = 0; i <= values.length; i++) {
    const hit = i < values.length && test(values[i], i);
    if (hit && start < 0) start = i;
    if (!hit && start >= 0) {
      if ((i - start) / fps >= minSeconds) found.push({ start: round(start / fps), end: round(i / fps) });
      start = -1;
    }
  }
  return found;
}

/** Integrated loudness, loudness range and true peak, plus silent gaps. */
export async function measureAudio(path, { signal } = {}) {
  const { stderr } = await runFfmpeg(['-i', path, '-vn', '-af', 'ebur128=peak=true,silencedetect=n=-50dB:d=1', '-f', 'null', '-'], { signal });
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  const number = (pattern) => {
    const match = pattern.exec(summary);
    return match ? Number(match[1]) : null;
  };
  const silences = [];
  for (const match of stderr.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g))
    silences.push({ start: round(Number(match[1])), end: round(Number(match[2])) });
  const open = /silence_start: ([\d.]+)(?![\s\S]*silence_end)/.exec(stderr);
  if (open) silences.push({ start: round(Number(open[1])), end: null });
  return {
    lufs: number(/I:\s+(-?[\d.]+) LUFS/),
    range: number(/LRA:\s+(-?[\d.]+) LU/),
    truePeak: number(/Peak:\s+(-?[\d.]+) dBFS/),
    silences,
  };
}

/** Measure one video. `target` optionally gives { duration } for the request. */
export async function evaluateVideo({ path, target = {} }, { signal } = {}) {
  const info = await probeVideo(path, { signal });
  // Bound full-length scans on hour-long exports. Short films are evaluated at source rate.
  const { frames, fps } = await grayFrames(path, { width: W, height: H, fps:info.duration>300?Math.min(info.fps,4):undefined, signal });
  const duration = frames.length / fps || info.duration;
  const stats = frames.map(frameStats);
  const diffs = frames.map((frame, i) => (i ? frameDiff(frames[i - 1], frame) : 0));

  const cuts = detectCuts(frames, fps);
  const bounds = [0, ...cuts, duration];
  const shots = bounds.slice(1).map((end, i) => end - bounds[i]);

  // Allow up to 0.5 s of fade at each end.
  const inside = (i) => i / fps >= 0.5 && i / fps <= duration - 0.5;
  // Washed out: much brighter and flatter than the 4 s around it (so one bad stretch is judged
  // against its neighbours, not against itself).
  const means = stats.map((s) => s.mean);
  const around = (i) => median(means.slice(Math.max(0, i - 2 * fps), i + 2 * fps)) ?? 0;
  const washouts = stretches(stats, fps, (s, i) => inside(i) && s.mean >= 150 && s.std <= 35 && s.mean - around(i) >= 40, 0.25);
  const blanks = stretches(stats, fps, (s, i) => inside(i) && (s.mean >= 245 || s.mean <= 8) && s.std <= 5, 0.3);
  // A held end card of up to 3 s is fine; any other still stretch of 2 s or more is flagged.
  const statics = stretches(diffs, fps, (d, i) => i > 0 && d < 0.4, 2).filter(
    (s) => s.end < duration - 0.1 || s.end - s.start > 3
  );
  const moving = diffs.filter((d, i) => i > 0 && d >= 0.4).length / Math.max(1, diffs.length - 1);

  const audio = info.hasAudio ? await measureAudio(path, { signal }) : null;
  let beatSync = null;
  if (info.hasAudio && cuts.length >= 3) {
    const grid = await detectBeats({ audioPath: path }, { signal });
    if (grid.beats.length >= 4 && grid.bpmConfidence !== 'uncertain') {
      const times = grid.beats.map((beat) => beat.time);
      const offsets = cuts.map((cut) => Math.min(...times.map((time) => Math.abs(time - cut))));
      const frame = 1 / fps;
      beatSync = {
        bpm: round(grid.bpm, 1),
        confidence: grid.bpmConfidence,
        onBeat: round(offsets.filter((offset) => offset <= 2 * frame + 1e-6).length / offsets.length),
        medianOffsetMs: round(median(offsets) * 1000, 0),
      };
    }
  }

  const findings = [];
  const add = (severity, code, message) => findings.push({ severity, code, message });
  for (const w of washouts) add('error', 'washout', `Whole frame washed out ${w.start}–${w.end} s.`);
  for (const b of blanks) add('error', 'blank', `Blank frame ${b.start}–${b.end} s.`);
  for (const s of statics) add('warning', 'static', `Nothing moves ${s.start}–${s.end} s.`);
  const flicker = shots.slice(1, -1).filter((length) => length < 0.4).length;
  if (flicker) add('warning', 'flicker-shots', `${flicker} shot${flicker > 1 ? 's' : ''} shorter than 0.4 s.`);
  if (target.duration && Math.abs(duration - target.duration) > Math.max(1, target.duration * 0.1))
    add('warning', 'duration', `Runs ${round(duration, 1)} s; asked for ${target.duration} s.`);
  if (!audio) add('warning', 'no-audio', 'No audio track.');
  else {
    if (audio.lufs == null || audio.lufs < -22 || audio.lufs > -9) add('error', 'loudness', `Integrated loudness ${audio.lufs} LUFS (aim for −16 to −12).`);
    else if (audio.lufs < -18 || audio.lufs > -12) add('warning', 'loudness', `Integrated loudness ${audio.lufs} LUFS (aim for −16 to −12).`);
    if (audio.truePeak != null && audio.truePeak > -1) add('warning', 'peak', `True peak ${audio.truePeak} dBFS (keep under −1).`);
    for (const gap of audio.silences.filter((g) => (g.end ?? duration) < duration - 0.1 || g.start < duration - 2.5))
      add('warning', 'silence', `Silent ${gap.start}–${gap.end ?? round(duration)} s.`);
  }
  if (beatSync && beatSync.onBeat < 0.5) add('warning', 'off-beat', `Only ${Math.round(beatSync.onBeat * 100)}% of cuts land on the beat.`);

  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.length - errors;
  return {
    file: path,
    score: Math.max(0, 100 - errors * 15 - warnings * 5),
    format: { width: info.width, height: info.height, fps: round(info.fps, 2), duration: round(duration) },
    pacing: {
      cuts: cuts.length,
      cutTimes: cuts,
      medianShot: round(median(shots)),
      longestShot: round(Math.max(...shots)),
      shortestShot: round(Math.min(...shots)),
    },
    frames: { moving: round(moving), meanLuma: round(median(stats.map((s) => s.mean)), 0), contrast: round(median(stats.map((s) => s.std)), 0) },
    audio: audio && { lufs: audio.lufs, range: audio.range, truePeak: audio.truePeak },
    beatSync,
    findings,
  };
}

/** Markdown table for one or more scorecards (the first is treated as the reference when compare is set). */
export function scorecardMarkdown(cards, { compare = false } = {}) {
  const name = (card) => card.label ?? card.file.split(/[\\/]/).pop();
  const rows = [
    ['Score', (c) => c.score],
    ['Size', (c) => `${c.format.width}×${c.format.height} ${c.format.fps} fps`],
    ['Duration (s)', (c) => c.format.duration],
    ['Cuts', (c) => c.pacing.cuts],
    ['Median shot (s)', (c) => c.pacing.medianShot],
    ['Longest shot (s)', (c) => c.pacing.longestShot],
    ['Moving frames', (c) => `${Math.round(c.frames.moving * 100)}%`],
    ['Contrast (luma σ)', (c) => c.frames.contrast],
    ['Loudness (LUFS)', (c) => c.audio?.lufs ?? '—'],
    ['True peak (dBFS)', (c) => c.audio?.truePeak ?? '—'],
    ['Music BPM', (c) => c.beatSync?.bpm ?? '—'],
    ['Cuts on beat', (c) => (c.beatSync ? `${Math.round(c.beatSync.onBeat * 100)}%` : '—')],
    ['Errors / warnings', (c) => `${c.findings.filter((f) => f.severity === 'error').length} / ${c.findings.filter((f) => f.severity !== 'error').length}`],
  ];
  const header = `| | ${cards.map((c, i) => (compare && i === 0 && name(c) !== 'reference' ? `${name(c)} (reference)` : name(c))).join(' | ')} |`;
  const lines = [header, `|---|${cards.map(() => '---').join('|')}|`, ...rows.map(([label, get]) => `| ${label} | ${cards.map(get).join(' | ')} |`)];
  for (const card of cards) {
    if (!card.findings.length) continue;
    lines.push('', `**${name(card)}**`, ...card.findings.map((f) => `- [${f.severity}] ${f.code}: ${f.message}`));
  }
  return lines.join('\n');
}
