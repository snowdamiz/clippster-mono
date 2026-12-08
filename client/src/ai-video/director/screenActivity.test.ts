import { describe, expect, it } from 'vitest';
import type { ScreenActivity, ScreenEvent } from '../runtime/workspace';
import { MAX_BRIEF_EVENTS, isUsefulScreenActivity, screenBrief, screenWindow } from './screenActivity';

const activity = (events: ScreenEvent[], screen = true): ScreenActivity => ({
  screen,
  stillShare: 0.8,
  fps: 10,
  start: 0,
  duration: 30,
  events,
  cursor: [
    { time: 1, x: 0.5, y: 0.5 },
    { time: 9, x: 0.6, y: 0.4 },
  ],
  counts: events.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.type]: (acc[e.type] ?? 0) + 1 }), {}),
});

describe('screen activity', () => {
  it('only counts screen recordings where something is clicked, typed or scrolled', () => {
    expect(isUsefulScreenActivity(activity([{ type: 'idle', start: 0, end: 30 }]))).toBe(false);
    expect(isUsefulScreenActivity(activity([{ type: 'click', time: 2, x: 0.5, y: 0.5, response: 'change' }], false))).toBe(false);
    expect(isUsefulScreenActivity(activity([{ type: 'click', time: 2, x: 0.5, y: 0.5, response: 'change' }]))).toBe(true);
  });

  it('keeps clicks and typing over minor changes when the brief would be too long', () => {
    const changes: ScreenEvent[] = Array.from({ length: MAX_BRIEF_EVENTS }, (_, i) => ({ type: 'change', time: i * 0.2, box: { x: 0, y: 0, w: 1, h: 0.1 } }));
    const brief = screenBrief(activity([...changes, { type: 'click', time: 29, x: 0.1, y: 0.2, response: 'screen' }, { type: 'typing', start: 5, end: 7, box: { x: 0, y: 0.5, w: 0.2, h: 0.05 } }]));
    expect(brief.events).toHaveLength(MAX_BRIEF_EVENTS);
    expect(brief.events.some((e) => e.type === 'click')).toBe(true);
    expect(brief.events.some((e) => e.type === 'typing')).toBe(true);
    expect(brief.more).toContain('2 smaller events');
    const times = brief.events.map((e) => ('time' in e ? e.time : e.start));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('reads one window with the pointer path', () => {
    const value = activity([
      { type: 'click', time: 2, x: 0.5, y: 0.5, response: 'change' },
      { type: 'typing', start: 8, end: 12, box: { x: 0, y: 0.5, w: 0.2, h: 0.05 } },
      { type: 'click', time: 20, x: 0.5, y: 0.5, response: 'change' },
    ]);
    const window = screenWindow(value, 5, 10);
    expect(window.events.map((e) => e.type)).toEqual(['typing']);
    expect(window.cursor).toEqual([{ time: 9, x: 0.6, y: 0.4 }]);
  });
});
