/**
 * Whole-frame defects the Hyperframes check can't see: a designed scene that washes out, goes
 * black or freezes. The sidecar samples small frames; this decides what is a problem. Intended
 * flashes and dips are skipped, footage is skipped (seeking video in a scan isn't frame-exact).
 */
import { DIP_HALF_SECONDS, FLASH_SECONDS, placeShots } from '../compiler/compile';
import type { EditDocument } from '../types';

export const SCAN_FPS = 10;
/** A scene stretch counts as washed out when it is this much brighter than the scene's usual look. */
const WASHOUT_LIFT = 40;
const WASHOUT_MIN_MEAN = 150;
const WASHOUT_MAX_STD = 35;
const WASHOUT_MIN_SECONDS = 0.25;
const BLANK_WHITE_MEAN = 245;
const BLANK_BLACK_MEAN = 8;
const BLANK_MAX_STD = 5;
const BLANK_MIN_SECONDS = 0.3;
/** Mean change of the 16×9 luma thumbnail between samples (0–255) below which nothing moves. */
const FROZEN_MAX_CHANGE = 0.15;
const FROZEN_MIN_SECONDS = 1.5;
const EDGE = 0.05;

export interface FrameSample {
  time: number;
  mean: number;
  std: number;
  thumb: number[];
}

interface Window {
  id: string;
  label: string;
  start: number;
  end: number;
}

/** Sample times inside every designed scene, and the stretches to ignore (intended transitions). */
export function frameScanPlan(document: EditDocument, fps = SCAN_FPS): { times: number[]; scenes: Window[]; skip: Array<[number, number]> } {
  const placed = placeShots(document);
  const scenes: Window[] = [];
  const skip: Array<[number, number]> = [];
  document.shots.forEach((shot, index) => {
    const { start, end } = placed[index];
    if (shot.scene) scenes.push({ id: shot.id, label: shot.scene.label || shot.description || shot.id, start, end });
    const previous = document.shots[index - 1];
    if (!previous) return;
    if (shot.transitionIn === 'flash') skip.push([start - EDGE, start + Math.min(FLASH_SECONDS, shot.duration * 0.8) + 0.1]);
    if (shot.transitionIn === 'dip') {
      const half = Math.min(DIP_HALF_SECONDS, previous.duration / 2, shot.duration / 2);
      skip.push([start - half - EDGE, start + half + EDGE]);
    }
  });
  const step = 1 / fps;
  const times: number[] = [];
  for (const scene of scenes) {
    for (let t = scene.start; t < scene.end - 1e-6; t += step) times.push(Math.round(t * 1000) / 1000);
  }
  return { times, scenes, skip };
}

/** Plain-language findings for the agent, empty when every scene looks fine. */
export function frameScanFindings(document: EditDocument, samples: FrameSample[]): string[] {
  const { scenes, skip } = frameScanPlan(document);
  const skipped = (t: number) => skip.some(([a, b]) => t >= a && t <= b);
  const findings: string[] = [];
  for (const scene of scenes) {
    const inside = samples
      .filter((sample) => sample.time >= scene.start && sample.time < scene.end)
      .sort((a, b) => a.time - b.time);
    if (inside.length < 2) continue;
    const usual = median(inside.filter((sample) => !skipped(sample.time)).map((sample) => sample.mean));
    const where = `in ${scene.id} (${scene.label})`;

    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean >= WASHOUT_MIN_MEAN && s.std <= WASHOUT_MAX_STD && s.mean >= usual + WASHOUT_LIFT, WASHOUT_MIN_SECONDS))
      findings.push(`[error] frame-washout: the whole frame is washed out from ${fmt(from)} to ${fmt(to)} s ${where}. A gsap.fromTo renders its from-state from frame 0 until its tween starts; for a layer that appears mid-scene use immediateRender: false or start it hidden in CSS.`);
    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean >= BLANK_WHITE_MEAN && s.std <= BLANK_MAX_STD, BLANK_MIN_SECONDS))
      findings.push(`[error] frame-blank: the frame is plain white from ${fmt(from)} to ${fmt(to)} s ${where}.`);
    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean <= BLANK_BLACK_MEAN && s.std <= BLANK_MAX_STD, BLANK_MIN_SECONDS))
      findings.push(`[error] frame-blank: the frame is black or empty from ${fmt(from)} to ${fmt(to)} s ${where}. Check that the background and content are visible from the scene's first frame.`);

    const still = inside.slice(1).map((sample, i) => ({ ...sample, change: thumbChange(inside[i], sample) }));
    for (const [from, to] of runs(still, (s) => s.change < FROZEN_MAX_CHANGE, FROZEN_MIN_SECONDS))
      findings.push(`[warning] frame-frozen: nothing moves from ${fmt(from)} to ${fmt(to)} s ${where}. Keep a slow drift, scale or parallax running through the whole scene.`);
  }
  return findings;
}

/** Stretches where every sample matches, at least `minSeconds` long (end inclusive of one sample step). */
function runs<T extends { time: number }>(samples: T[], match: (sample: T) => boolean, minSeconds: number): Array<[number, number]> {
  const found: Array<[number, number]> = [];
  let first: T | null = null;
  let last: T | null = null;
  const close = () => {
    if (first && last && last.time - first.time + 1 / SCAN_FPS >= minSeconds - 1e-6) found.push([first.time, last.time]);
    first = last = null;
  };
  for (const sample of samples) {
    if (match(sample)) {
      first ??= sample;
      last = sample;
    } else close();
  }
  close();
  return found;
}

function thumbChange(a: FrameSample, b: FrameSample): number {
  const n = Math.min(a.thumb.length, b.thumb.length);
  if (!n) return Number.POSITIVE_INFINITY;
  let total = 0;
  for (let i = 0; i < n; i++) total += Math.abs(a.thumb[i] - b.thumb[i]);
  return total / n;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const fmt = (t: number) => (Math.round(t * 100) / 100).toString();
