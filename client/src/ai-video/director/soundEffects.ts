import type { ScreenActivity } from '../runtime/workspace';
import type { EditDocument, EditShot } from '../types';
import type { MusicScore, ScoreEffect } from './musicScore';

/** Sound effects and typing spans in video seconds, ready for the synthesizer. */
export interface ResolvedSounds {
  effects: Array<{ time: number; sound: ScoreEffect['sound']; gain?: number }>;
  typing: Array<{ start: number; end: number }>;
  errors: string[];
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

interface ShotWindow {
  shot: EditShot;
  start: number;
  sourceStart: number;
  sourceEnd: number;
}

function shotWindows(document: Pick<EditDocument, 'shots'>): Map<string, ShotWindow> {
  const windows = new Map<string, ShotWindow>();
  let start = 0;
  for (const shot of document.shots) {
    const speed = shot.speed || 1;
    windows.set(shot.id, { shot, start, sourceStart: shot.sourceIn, sourceEnd: shot.sourceIn + shot.duration * speed });
    start = r3(start + shot.duration);
  }
  return windows;
}

/** Video time of a moment in a shot's source clip, or null when the shot doesn't show it. */
function toVideoTime(window: ShotWindow, sourceTime: number): number | null {
  if (sourceTime < window.sourceStart - 1e-6 || sourceTime > window.sourceEnd + 1e-6) return null;
  return r3(window.start + (sourceTime - window.sourceStart) / (window.shot.speed || 1));
}

/** Fingerprint of shot timing: composed sounds go stale when it changes. */
export function shotTimingKey(document: Pick<EditDocument, 'shots'>): string {
  return document.shots.map((shot) => `${shot.id}:${shot.mediaId ?? '-'}:${shot.sourceIn}:${shot.duration}:${shot.speed}`).join('|');
}

/** Whether a score places anything relative to the edit's shots. */
export function scoreUsesShots(score: MusicScore): boolean {
  return Boolean(
    score.screenSounds || score.effects?.some((effect) => effect.shot) || score.typing?.some((span) => span.shot)
  );
}

/**
 * Turn a score's effects into video times: shot-relative effects through the edit's shots, and
 * with `screenSounds`, a click for every detected click and key ticks for every typing span the
 * edit actually shows from a screen recording.
 */
export function resolveSounds(
  score: MusicScore,
  document: Pick<EditDocument, 'shots'> | null,
  screen: Record<string, ScreenActivity> = {}
): ResolvedSounds {
  const errors: string[] = [];
  const effects: ResolvedSounds['effects'] = [];
  const typing: ResolvedSounds['typing'] = [];
  const windows = document ? shotWindows(document) : new Map<string, ShotWindow>();
  const needsEdit = 'Submit the edit with set_edit first: shot-relative sounds and screenSounds are placed through its shots.';
  if (scoreUsesShots(score) && !document) return { effects, typing, errors: [needsEdit] };

  for (const [index, effect] of (score.effects ?? []).entries()) {
    if (effect.time !== undefined) {
      effects.push({ time: r3(effect.time), sound: effect.sound, ...(effect.gain !== undefined && { gain: effect.gain }) });
      continue;
    }
    const window = windows.get(effect.shot!);
    const time = window ? toVideoTime(window, effect.sourceTime!) : null;
    if (time === null)
      errors.push(
        window
          ? `effects[${index}]: shot ${effect.shot} shows its clip from ${r3(window.sourceStart)} to ${r3(window.sourceEnd)} s; sourceTime ${effect.sourceTime} is outside it.`
          : `effects[${index}]: there is no shot ${effect.shot}.`
      );
    else effects.push({ time, sound: effect.sound, ...(effect.gain !== undefined && { gain: effect.gain }) });
  }

  for (const [index, span] of (score.typing ?? []).entries()) {
    if (span.start !== undefined && span.end !== undefined) {
      typing.push({ start: r3(span.start), end: r3(span.end) });
      continue;
    }
    const window = windows.get(span.shot!);
    if (!window) {
      errors.push(`typing[${index}]: there is no shot ${span.shot}.`);
      continue;
    }
    const start = toVideoTime(window, Math.max(window.sourceStart, span.sourceStart!));
    const end = toVideoTime(window, Math.min(window.sourceEnd, span.sourceEnd!));
    if (start === null || end === null || end <= start) errors.push(`typing[${index}]: shot ${span.shot} doesn't show that span.`);
    else typing.push({ start, end });
  }

  if (score.screenSounds && document) {
    for (const window of windows.values()) {
      const activity = window.shot.mediaId ? screen[window.shot.mediaId] : undefined;
      if (!activity) continue;
      for (const event of activity.events) {
        if (event.type === 'click') {
          const time = toVideoTime(window, event.time);
          if (time !== null) effects.push({ time, sound: 'click' });
        } else if (event.type === 'typing') {
          const from = Math.max(event.start, window.sourceStart);
          const to = Math.min(event.end, window.sourceEnd);
          const start = to > from ? toVideoTime(window, from) : null;
          const end = to > from ? toVideoTime(window, to) : null;
          if (start !== null && end !== null && end - start >= 0.2) typing.push({ start, end });
        }
      }
    }
  }

  effects.sort((a, b) => a.time - b.time);
  typing.sort((a, b) => a.start - b.start);
  return { effects, typing, errors };
}
