import { describe, expect, it } from 'vitest';
import type { ScreenActivity } from '../runtime/workspace';
import type { EditShot } from '../types';
import { validateScore } from './musicScore';
import { resolveSounds, shotTimingKey } from './soundEffects';

const shot = (id: string, mediaId: string | null, sourceIn: number, duration: number, speed = 1): EditShot => ({
  id, mediaId, scene: mediaId ? null : { composition: 'compositions/t.html', label: 'T', variables: {} },
  sourceIn, duration, speed, move: 'none', transitionIn: 'cut', refShot: null, description: '', alternates: [],
});
const document = { shots: [shot('title', null, 0, 2), shot('demo', 'rec', 10, 4), shot('fast', 'rec', 30, 2, 2)] };
const screen: Record<string, ScreenActivity> = {
  rec: {
    screen: true, stillShare: 0.9, fps: 10, start: 0, duration: 60,
    events: [
      { type: 'click', time: 11, x: 0.2, y: 0.3, response: 'change' },
      { type: 'click', time: 20, x: 0.2, y: 0.3, response: 'change' }, // not shown
      { type: 'typing', start: 12, end: 16, box: { x: 0, y: 0, w: 0.2, h: 0.05 } },
      { type: 'click', time: 32, x: 0.5, y: 0.5, response: 'screen' },
    ],
    cursor: [],
    counts: { click: 3, typing: 1 },
  },
};
const base = { style: 'synthwave', bpm: 120, key: 'A minor', sections: [{ bars: 4, energy: 'mid', chords: ['Am'] }], hits: [], ending: 'ring' };

describe('resolveSounds', () => {
  it('places screen clicks and typing through the shots that show them, speed included', () => {
    const score = validateScore({ ...base, screenSounds: true }).score!;
    const { effects, typing, errors } = resolveSounds(score, document, screen);
    expect(errors).toEqual([]);
    // demo shows 10–14 s of the clip from 2 s; fast shows 30–34 s at 2× from 6 s.
    expect(effects).toEqual([{ time: 3, sound: 'click' }, { time: 7, sound: 'click' }]);
    expect(typing).toEqual([{ start: 4, end: 6 }]);
  });

  it('maps shot-relative effects and reports ones the shot does not show', () => {
    const score = validateScore({ ...base, effects: [{ shot: 'demo', sourceTime: 13, sound: 'pop' }, { shot: 'demo', sourceTime: 2, sound: 'pop' }, { time: 1, sound: 'whoosh' }] }).score!;
    const { effects, errors } = resolveSounds(score, document, screen);
    expect(effects).toEqual([{ time: 1, sound: 'whoosh' }, { time: 5, sound: 'pop' }]);
    expect(errors).toEqual(['effects[1]: shot demo shows its clip from 10 to 14 s; sourceTime 2 is outside it.']);
  });

  it('needs the edit first for anything placed by shot', () => {
    const score = validateScore({ ...base, screenSounds: true }).score!;
    expect(resolveSounds(score, null, screen).errors[0]).toContain('set_edit first');
  });

  it('changes its timing key when shots move', () => {
    const moved = { shots: [document.shots[0], { ...document.shots[1], duration: 5 }, document.shots[2]] };
    expect(shotTimingKey(moved)).not.toBe(shotTimingKey(document));
  });
});
