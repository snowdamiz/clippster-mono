import { describe, it, expect } from 'vitest';
import { grade, parseCube } from './nodes/cube-lut';
import { excludeRange } from '../../services/database/clip-versions';
import { hasFeatheredMasks } from './nodes/mask-compositor';
import { buildAudioEffectChain } from '../lib/media/audio-effect-nodes';
import type { AudioEffect } from '../types/audio-effects';

describe('media regressions', () => {
  it('splits a transcript selection without removing gaps or touching source data', () => {
    const parts = [{ start_time: 2, end_time: 6 }, { start_time: 10, end_time: 13 }];
    expect(excludeRange(parts, 3, 4)).toEqual([{ start_time: 2, end_time: 3 }, { start_time: 4, end_time: 6 }, parts[1]]);
    expect(excludeRange(parts, 5, 11)).toEqual([{ start_time: 2, end_time: 5 }, { start_time: 11, end_time: 13 }]);
    expect(excludeRange(parts, 0, 20)).toEqual([]);
    expect(() => excludeRange(parts, 3, 1)).toThrow();
  });
  it('trilinearly interpolates a red-inverting cube and preserves opacity', () => {
    const cube = parseCube('LUT_3D_SIZE 2\n1 0 0\n0 0 0\n1 1 0\n0 1 0\n1 0 1\n0 0 1\n1 1 1\n0 1 1');
    const data = new Uint8ClampedArray([30, 60, 90, 127, 255, 0, 255, 255]);
    grade(data, cube);
    expect([...data]).toEqual([225, 60, 90, 127, 0, 0, 255, 255]);
    expect(() => parseCube('LUT_3D_SIZE 2\n0 0 0')).toThrow();
  });
  it('routes feathered masks separately', () => {
    expect(hasFeatheredMasks([{feather: 5}] as Parameters<typeof hasFeatheredMasks>[0])).toBe(true);
    expect(hasFeatheredMasks([])).toBe(false);
  });
  it('adds all three requested audio processors to the playback chain', () => {
    const node = () => ({ gain: { value: 0 }, delayTime: { value: 0 }, connect: (n: unknown) => n, start() {} });
    const ctx = { sampleRate: 1000, createGain: node, createDelay: node, createBufferSource: node,
      createConvolver: node, createChannelSplitter: node, createBuffer: (_: number, n: number) => ({getChannelData: () => new Float32Array(n)}) };
    const effects = [{type:'reverb', decay:1, damping:20, preDelay:1}, {type:'pitchShift', semitones:3}, {type:'delay', time:100, feedback:50}]
      .map(fx => ({ ...fx, enabled:true, mix:50 })) as AudioEffect[];
    expect(buildAudioEffectChain(ctx as unknown as AudioContext, effects)).toHaveLength(3);
  });
});
