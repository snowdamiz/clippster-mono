import { describe, expect, it } from 'vitest';
import { buildRequestText } from './buildRequest';

const state = { hasPlan: false, hasPlanChat: false, hasExample: false, hasClips: true, typed: '' };

describe('buildRequestText', () => {
  it('keeps the standard requests when nothing was typed', () => {
    expect(buildRequestText(state)).toBe('Make one video from my clips.');
    expect(buildRequestText({ ...state, hasExample: true })).toBe('Make all these clips into one to match this video.');
    expect(buildRequestText({ ...state, hasExample: true, hasClips: false })).toBe('Make a video like this example.');
    expect(buildRequestText({ ...state, hasPlanChat: true })).toBe('Build it from what we talked about.');
    expect(buildRequestText({ ...state, hasPlanChat: true, hasPlan: true })).toBe('Build this video.');
  });

  it('sends a typed but unsent description instead of a generic request', () => {
    expect(buildRequestText({ ...state, typed: '  Hype teaser, end on "Friday 7 PM"  ' })).toBe('Hype teaser, end on "Friday 7 PM"');
    expect(buildRequestText({ ...state, hasExample: true, typed: 'Same energy, my clips' })).toBe('Same energy, my clips');
  });

  it('adds typed words to a planned build as a last instruction', () => {
    expect(buildRequestText({ ...state, hasPlan: true, hasPlanChat: true, typed: 'make the title red' })).toBe(
      'Build this video. Also: make the title red'
    );
  });

  it('caps very long typed text', () => {
    expect(buildRequestText({ ...state, typed: 'x'.repeat(5000) })).toHaveLength(2000);
  });
});
