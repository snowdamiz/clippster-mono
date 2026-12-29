import type { VideoPlan, EditDocument } from '../types';

export const styles = {
  auto: 'Automatic',
  launch: 'Premium product launch',
  cinematic: 'Cinematic',
  motion: 'Motion graphics',
  commercial: 'Commercial',
  documentary: 'Documentary',
  social: 'High-energy social',
  gaming: 'Gaming',
  podcast: 'Podcast',
  minimal: 'Minimalist',
  tutorial: 'Tutorial',
  type: 'Kinetic typography',
  creator: 'Creator Playbook',
  reference: 'Match reference',
};
export const voices = {
  off: 'No voiceover',
  af_heart: 'Heart · US female',
  af_bella: 'Bella · US female',
  am_michael: 'Michael · US male',
  am_adam: 'Adam · US male',
  bf_emma: 'Emma · UK female',
  bm_george: 'George · UK male',
  upload: 'Use a recording',
};
export interface Production {
  style: keyof typeof styles;
  voice: keyof typeof voices;
  speed: number;
  volume: number;
  pronunciation: string;
}
export const defaults: Production = {
  style: 'auto',
  voice: 'off',
  speed: 1,
  volume: 1,
  pronunciation: '',
};
export interface VoiceFile {
  src: string;
  duration: number;
  wav?: string;
}
export interface VoiceCue extends VoiceFile {
  start: number;
  text: string;
}
export interface Storyboard extends VideoPlan {
  settings: Production;
  cues: VoiceCue[];
}

const voiceAsset = /^assets\/voice\/[a-f0-9]{64}\.wav$/;
export function arrange(
  plan: VideoPlan,
  settings: Production,
  files: (VoiceFile | null)[],
  lockTiming = false
): Storyboard {
  const beats = plan.beats.map((b) => ({ ...b }));
  if (
    !beats.length ||
    beats.some(
      (b) => !b.what.trim() || !Number.isFinite(b.seconds) || b.seconds < 0.5 || b.seconds > 300
    )
  )
    throw Error('Each scene needs a description and a duration from 0.5 to 300 seconds.');
  const total = beats.reduce((sum, b) => sum + b.seconds, 0);
  if (total > 3600) throw Error('Keep the plan within one hour.');
  const cues: VoiceCue[] = [];
  if (settings.voice !== 'off') {
    if (
      files.some(
        (f) => f && (!Number.isFinite(f.duration) || f.duration <= 0 || !voiceAsset.test(f.src))
      )
    )
      throw Error('Invalid voice clip.');
    if (settings.voice !== 'upload' && beats.some((b, i) => !!b.narration?.trim() !== !!files[i]))
      throw Error('A voice line is missing. Regenerate narration.');
    if (!files.some(Boolean)) throw Error('Add voiceover lines or turn narration off.');
    if (settings.voice === 'upload') {
      const f = files[0]!;
      if (f.duration > total)
        throw Error(
          'Your recording needs ' + Math.ceil(f.duration) + ' seconds. Extend the storyboard first.'
        );
      cues.push({ src: f.src, duration: f.duration, start: 0, text: '' });
    } else {
      // Borrow spare time proportionally. Never speed up speech or truncate a syllable.
      const min = beats.map((_, i) =>
        files[i] ? Math.ceil((files[i]!.duration + 0.16) * 30) / 30 : 0.5
      );
      const wanted = beats.map((b) => b.seconds);
      const short = min.reduce((n, t, i) => n + Math.max(0, t - wanted[i]), 0);
      const spare = min.reduce((n, t, i) => n + Math.max(0, wanted[i] - t), 0);
      if (lockTiming && short > 1e-6)
        throw Error('A line is longer than its scene. Shorten it or raise the speed.');
      if (short > spare + 1e-6)
        throw Error(
          'Narration needs ' +
            Math.ceil(total + short - spare) +
            ' seconds. Shorten the script or extend the plan.'
        );
      let at = 0;
      for (const [i, b] of beats.entries()) {
        const file = files[i];
        b.seconds = min[i] + Math.max(0, wanted[i] - min[i]) * (spare > 0 ? 1 - short / spare : 0);
        if (file)
          cues.push({
            start: at + 0.06,
            duration: file.duration,
            src: file.src,
            text: b.narration?.trim() || '',
          });
        at += b.seconds;
      }
    }
  }
  return { ...plan, seconds: total, beats, settings: { ...settings }, cues };
}

export function publicBrief(board: Storyboard) {
  const { settings, cues, ...plan } = board;
  return {
    ...plan,
    beats: plan.beats.map(({ narration, ...beat }) => beat),
    style: settings.style,
    narration: cues.map(({ start, duration, text }) => ({ start, duration, text })),
  };
}

export function voiceIssues(doc: EditDocument) {
  const board = doc.storyboard;
  if (!board) return [];
  if (
    !Array.isArray(board.cues) ||
    !Number.isFinite(board.settings?.volume) ||
    board.settings.volume < 0 ||
    board.settings.volume > 1.5
  )
    return ['Invalid voice settings.'];
  const duration = doc.shots.reduce((sum, s) => sum + s.duration, 0);
  const issues: string[] = [];
  let end = 0;
  for (const cue of board.cues) {
    if (
      !voiceAsset.test(cue.src) ||
      !Number.isFinite(cue.start) ||
      !Number.isFinite(cue.duration) ||
      cue.start < end - 1e-6 ||
      cue.duration <= 0
    )
      issues.push('Invalid or overlapping voice clips.');
    end = cue.start + cue.duration;
  }
  if (end > duration + 0.001)
    issues.push(
      'The cut ends before the voiceover. Allow at least ' +
        end.toFixed(2) +
        ' seconds or shorten the script.'
    );
  return issues;
}

export function duckPoints(cues: VoiceCue[], length: number, volume: number, fade: number) {
  const points: { t: number; v: number }[] = [];
  const add = (t: number, v: number) => {
    const time = Math.max(0, Math.min(length, t));
    const last = points[points.length - 1];
    const p = { t: Math.round(time * 1000) / 1000, v };
    if (last?.t === p.t) last.v = Math.min(last.v, v);
    else points.push(p);
  };
  add(0, volume);
  let end = -1;
  for (const cue of cues) {
    if (cue.start >= length - fade) break;
    if (cue.start - end > 0.5) {
      if (end >= 0) add(end + 0.28, volume);
      add(cue.start - 0.16, volume);
    }
    add(cue.start, volume * 0.22);
    end = Math.min(cue.start + cue.duration, length - fade);
    add(end, volume * 0.22);
  }
  if (end < length - fade - 0.28) {
    if (end >= 0) add(end + 0.28, volume);
    add(length - fade, volume);
  }
  add(length, 0);
  return points;
}
