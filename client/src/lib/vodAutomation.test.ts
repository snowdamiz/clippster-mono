import { describe, expect, it } from 'vitest';
import { scanWindow, newestVod, type VodRule } from './vodAutomation';

const rule: VodRule = {
  platform: 'kick',
  channel: 'demo',
  promptId: 'prompt',
  range: 'first',
  minutes: 60,
  stopAfterHours: 4,
};
describe('VOD automation', () => {
  it('bounds first and last on an eight hour recording', () => {
    expect(scanWindow(rule, 28800)).toEqual({ startTime: 0, endTime: 3600, credits: 60 });
    expect(scanWindow({ ...rule, range: 'last' }, 28800)).toEqual({
      startTime: 25200,
      endTime: 28800,
      credits: 60,
    });
    expect(scanWindow({ ...rule, range: 'last' }, 61)).toEqual({
      startTime: 0,
      endTime: 61,
      credits: 2,
    });
  });
  it('only removes the entire VOD cap on explicit opt-out', () => {
    const entire = { ...rule, range: 'entire' } as const;
    expect(scanWindow(entire, 28800)).toEqual({ startTime: 0, endTime: 14400, credits: 240 });
    expect(scanWindow({ ...entire, stopAfterHours: 1.5 }, 28800).credits).toBe(90);
    expect(scanWindow({ ...entire, stopAfterHours: null }, 28800).credits).toBe(480);
    expect(scanWindow(entire, 300).credits).toBe(5);
    for (const value of [0, -1, NaN, Infinity, undefined]) {
      expect(() => scanWindow({ ...entire, stopAfterHours: value as number }, 28800)).toThrow();
      expect(() => scanWindow(rule, value as number)).toThrow();
    }
  });
  it('skips live streams and highlights', () => {
    const vod = {
      clipId: 'current',
      title: 'VOD',
      clipType: 'COMPLETE',
      playlistUrl: 'url',
    } as const;
    expect(
      newestVod([
        { ...vod, isLive: true },
        { ...vod, clipType: 'HIGHLIGHT' },
        vod,
        { ...vod, clipId: 'older' },
      ])
    ).toBe(vod);
  });
});
