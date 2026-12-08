import { describe, expect, it } from 'vitest';
import { frameScanFindings, frameScanPlan, type FrameSample } from './frameScan';
import type { EditDocument, EditShot } from '../types';

const scene = (id: string, duration: number, transitionIn: EditShot['transitionIn'] = 'cut'): EditShot => ({
  id,
  mediaId: null,
  scene: { composition: `compositions/${id}.html`, label: id, variables: {} },
  sourceIn: 0,
  duration,
  speed: 1,
  move: 'none',
  transitionIn,
  refShot: null,
  description: id,
  alternates: [],
});
const footage = (id: string, duration: number): EditShot => ({ ...scene(id, duration), scene: null, mediaId: 'm1', sourceIn: 0 });
const doc = (shots: EditShot[]): EditDocument => ({
  title: 'QA',
  format: { width: 1920, height: 1080, fps: 30 },
  clipAudio: 1,
  music: null,
  shots,
  overlays: [],
});
/** Samples at 10 fps from `from` to `to`; `look(t)` gives mean/std, thumbs drift unless `still`. */
function samples(from: number, to: number, look: (t: number) => { mean: number; std: number; still?: boolean }): FrameSample[] {
  const out: FrameSample[] = [];
  for (let i = 0; Math.round((from + i / 10) * 1000) / 1000 < to - 1e-6; i++) {
    const time = Math.round((from + i / 10) * 1000) / 1000;
    const { mean, std, still } = look(time);
    out.push({ time, mean, std, thumb: Array.from({ length: 144 }, (_, k) => (still ? 40 : 40 + ((k + i * 7) % 13))) });
  }
  return out;
}

describe('frameScanPlan', () => {
  it('samples only designed scenes and skips intended flashes and dips', () => {
    const plan = frameScanPlan(doc([scene('a', 2), footage('b', 2), scene('c', 1, 'flash'), scene('d', 1, 'dip')]));
    expect(plan.times[0]).toBe(0);
    expect(plan.times.some((t) => t >= 2 && t < 4)).toBe(false);
    expect(plan.times.filter((t) => t >= 4 && t < 5)).toHaveLength(10);
    expect(plan.skip).toEqual([
      [3.95, 4.3],
      [4.7, 5.3],
    ]);
  });
});

describe('frameScanFindings', () => {
  it('flags a stretch that is much brighter and flatter than the rest of the scene', () => {
    const document = doc([scene('callout', 2)]);
    const found = frameScanFindings(document, samples(0, 2, (t) => (t < 0.5 ? { mean: 178, std: 29 } : { mean: 113, std: 54 })));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/frame-washout.*0 to 0.4 s in callout/);
    expect(found[0]).toMatch(/immediateRender: false/);
  });

  it('ignores the white flash at a flash transition', () => {
    const document = doc([scene('a', 2), scene('b', 2, 'flash')]);
    const found = frameScanFindings(document, samples(0, 4, (t) => (t >= 2 && t < 2.3 ? { mean: 255, std: 0 } : { mean: 60, std: 40 })));
    expect(found).toEqual([]);
  });

  it('does not flag a scene that is bright by design', () => {
    const document = doc([scene('card', 2)]);
    expect(frameScanFindings(document, samples(0, 2, () => ({ mean: 232, std: 30 })))).toEqual([]);
  });

  it('flags black frames outside a dip, but not the dip itself', () => {
    const blackStart = frameScanFindings(doc([scene('a', 2)]), samples(0, 2, (t) => (t < 0.5 ? { mean: 2, std: 1 } : { mean: 60, std: 40 })));
    expect(blackStart[0]).toMatch(/frame-blank: the frame is black/);
    const dip = frameScanFindings(doc([scene('a', 2), scene('b', 2, 'dip')]), samples(0, 4, (t) => (t > 1.8 && t < 2.2 ? { mean: 0, std: 0 } : { mean: 60, std: 40 })));
    expect(dip).toEqual([]);
  });

  it('warns when a scene stops moving for a long stretch', () => {
    const found = frameScanFindings(doc([scene('end', 3)]), samples(0, 3, (t) => ({ mean: 40, std: 30, still: t >= 1 })));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/\[warning\] frame-frozen/);
  });
});
