import { invoke } from '@tauri-apps/api/core';
import type { Angle, Cut } from './sequence';

export async function peaks(
  videoPath: string,
  startTime: number,
  duration: number,
  hz: number,
  signal: AbortSignal
) {
  const data: number[] = [];
  for (let i = 0; i < duration; i += 10000 / hz) {
    signal.throwIfAborted();
    const length = Math.min(duration - i, 10000 / hz);
    const result = await invoke<{ max: number }[]>('extract_audio_peaks_for_range', {
      videoPath,
      startTime: startTime + i,
      duration: length,
      numPeaks: Math.ceil(length * hz),
    });
    if (!result.length) throw Error('No audio peaks available.');
    data.push(...result.map((x) => x.max));
  }
  return data;
}
// Positive lag means matching material occurs later in the candidate file.
function correlation(a: number[], b: number[], lag: number) {
  let x = 0,
    y = 0,
    xx = 0,
    yy = 0,
    xy = 0;
  const start = Math.max(0, -lag),
    end = Math.min(a.length, b.length - lag),
    n = end - start;
  if (n < Math.min(a.length, b.length) * 0.35) return -1;
  for (let i = start; i < end; i++) {
    const u = a[i],
      v = b[i + lag];
    x += u;
    y += v;
    xx += u * u;
    yy += v * v;
    xy += u * v;
  }
  const variance = (xx - (x * x) / n) * (yy - (y * y) / n);
  return variance > 1e-10 ? (xy - (x * y) / n) / Math.sqrt(variance) : -1;
}
export function estimateOffset(reference: number[], candidate: number[]) {
  const reduce = (a: number[]) =>
    Array.from({ length: Math.floor(a.length / 10) }, (_, i) =>
      a.slice(i * 10, i * 10 + 10).reduce((s, v) => s + v, 0)
    );
  const a = reduce(reference),
    b = reduce(candidate);
  if (Math.min(a.length, b.length) < 20) return null;
  const scores = Array.from({ length: a.length + b.length - 1 }, (_, i) => {
    const lag = i - a.length + 1;
    return { lag, score: correlation(a, b, lag) };
  }).sort((x, y) => y.score - x.score);
  // Refine distinct candidates before testing ambiguity. A partial bin can
  // make the correct coarse peak look weaker than a repeated beat.
  const refined: { score: number; lag: number }[] = [];
  for (const coarse of scores) {
    if (coarse.score < 0.25 || refined.length === 8) break;
    if (refined.some((r) => Math.abs(r.lag - coarse.lag * 10) <= 30)) continue;
    let peak = { score: -1, lag: 0 };
    for (let lag = coarse.lag * 10 - 10; lag <= coarse.lag * 10 + 10; lag++) {
      const score = correlation(reference, candidate, lag);
      if (score > peak.score) peak = { score, lag };
    }
    refined.push(peak);
  }
  refined.sort((x, y) => y.score - x.score);
  if (!refined.length || refined[0].score < 0.35 || refined[1]?.score >= refined[0].score - 0.045)
    return null;
  return refined[0].lag / 100;
}

export interface Signal {
  level: number;
  face: number;
  motion: number;
  reaction: number;
}
export interface Direction {
  mode: 'Podcast' | 'Interview' | 'Gaming' | 'Multi-stream' | 'Event' | 'Custom';
  minimum: number;
  reactions: number;
  follow: boolean;
  best: boolean;
}
export function direct(
  angles: Angle[],
  signals: Signal[][],
  options: Direction,
  duration: number,
  fps: number
) {
  const cuts: Cut[] = [];
  let active = -1;
  for (let i = 0; i < signals[0].length; i++) {
    const time = Math.round(i * 0.5 * fps) / fps;
    if (
      time >= duration ||
      (cuts.length &&
        (time - cuts[cuts.length - 1].time < options.minimum || duration - time < options.minimum))
    )
      continue;
    const ranked = angles
      .map((a, k) => {
        const x = signals[k][i];
        const action = ['Event', 'Gaming', 'Multi-stream'].includes(options.mode);
        const face = a.role === 'Facecam' || a.role === 'Speaker' || a.role === 'Reaction';
        const reaction = face && options.reactions > 0 && x.reaction > 1 - options.reactions / 100;
        const score =
          a.priority * 0.08 +
          (options.follow && face ? x.level * 1.6 : 0) +
          (options.best ? (action ? x.motion : x.face) * 0.8 : 0) +
          (reaction ? 1.3 : 0) +
          (options.mode === 'Gaming' && a.role === 'Gameplay' ? 0.85 : 0) +
          (a.role === 'Wide' && options.mode === 'Interview' ? 0.3 : 0) +
          (active === k ? 0.16 : 0);
        return { k, score };
      })
      .sort((a, b) => b.score - a.score);
    if (ranked[0].k !== active) {
      active = ranked[0].k;
      cuts.push({ time, id: angles[active].id });
    }
  }
  return cuts;
}

function timecode([code, rate]: [string, string]) {
  const parts = /^(\d\d):(\d\d):(\d\d)([:;])(\d\d)$/.exec(code);
  const [num, den] = rate.split('/').map(Number);
  const fps = num / den,
    nominal = Math.round(fps);
  if (
    !parts ||
    !Number.isFinite(fps) ||
    fps <= 0 ||
    +parts[1] >= 24 ||
    +parts[2] >= 60 ||
    +parts[3] >= 60 ||
    +parts[5] >= nominal
  )
    throw Error('Invalid embedded timecode');
  const minutes = +parts[1] * 60 + +parts[2];
  let frames = (minutes * 60 + +parts[3]) * nominal + +parts[5];
  let dayFrames = 86400 * nominal;
  if (parts[4] === ';') {
    if (![30, 60].includes(nominal) || Math.abs(fps - (nominal * 1000) / 1001) > 0.001)
      throw Error('Unsupported drop-frame rate');
    const skip = nominal / 15;
    if (minutes % 10 !== 0 && +parts[3] === 0 && +parts[5] < skip)
      throw Error('Invalid skipped frame number in drop-frame timecode');
    frames -= skip * (minutes - Math.floor(minutes / 10));
    dayFrames -= skip * (1440 - 144);
  }
  return { seconds: frames / fps, day: dayFrames / fps };
}

export function timecodeSeconds(value: [string, string]) {
  return timecode(value).seconds;
}

export function timecodeOffsets(values: [string, string][]) {
  const clocks = values.map(timecode);
  const first = clocks[0];
  return clocks.map((clock) => {
    if (Math.abs(clock.day - first.day) > 1)
      throw Error('Incompatible timecode clocks. Match the cameras by audio instead.');
    const delta = first.seconds - clock.seconds;
    return delta - Math.round(delta / clock.day) * clock.day;
  });
}
