import { describe, expect, it } from 'vitest';
import { scoreSeconds, scoreSummary, validateScore } from './musicScore';

const valid = {
  bpm: 120,
  key: 'A minor',
  style: 'synthwave',
  sections: [
    { bars: 2, energy: 'intro', chords: ['Am', 'F'] },
    { bars: 6, energy: 'high', chords: ['Am', 'F', 'C', 'G'] },
  ],
  hits: [{ beat: 8, sound: 'impact' }, { beat: 8.1, sound: 'whoosh' }],
  ending: 'ring',
};

describe('validateScore', () => {
  it('normalises a valid score and snaps hits to 16th notes', () => {
    const { score, errors } = validateScore(valid);
    expect(errors).toEqual([]);
    expect(score?.hits).toEqual([
      { beat: 8, sound: 'impact' },
      { beat: 8, sound: 'whoosh' },
    ]);
    expect(scoreSeconds(score!)).toBe(16);
  });

  it('explains every problem at once', () => {
    const { score, errors } = validateScore({
      bpm: 300,
      style: 'polka',
      sections: [{ bars: 0, energy: 'loud', chords: ['H7'] }],
      hits: [{ beat: 99, sound: 'impact' }],
    });
    expect(score).toBeNull();
    expect(errors).toEqual([
      'style must be one of synthwave, house, pop, hiphop, lofi, cinematic, ambient, rock, none.',
      'bpm must be a number from 60 to 180.',
      'sections[0]: bars must be a whole number from 1 to 64.',
      'sections[0]: energy must be one of intro, low, mid, high, drop, break, outro.',
      'sections[0]: unknown chord H7. Use names like Am, F, C#m7, Bbmaj7, Dsus4, G5.',
      'hits[0]: needs a beat from 0 to 0 and a sound (impact, riser, whoosh, stop).',
    ]);
  });

  it('caps the length', () => {
    const { errors } = validateScore({ ...valid, bpm: 60, sections: [{ bars: 64, energy: 'mid', chords: ['C'] }, { bars: 64, energy: 'mid', chords: ['C'] }, { bars: 64, energy: 'mid', chords: ['C'] }] });
    expect(errors).toEqual(['The music is 768 s long; the limit is 600 s.']);
  });
});

describe('scoreSummary', () => {
  it('tells the AI how to use the track and where the grid falls', () => {
    const text = scoreSummary(validateScore(valid).score!, 'g1');
    expect(text).toContain('Composed 16 s of synthwave at 120 BPM as media "g1".');
    expect(text).toContain('"music": {"mediaId": "g1", "start": 0, "volume": 0.9}');
    expect(text).toContain('a beat every 0.5 s, a bar every 2 s. Sections: intro 0–4 s, high 4–16 s.');
    expect(text).toContain('Hits: impact at 4 s, whoosh at 4 s.');
  });
});

describe('sound effects in a score', () => {
  it('accepts effects by video time or by shot, typing spans and ducking', () => {
    const { score, errors } = validateScore({
      ...valid,
      effects: [{ time: 1.5, sound: 'click' }, { shot: 's2', sourceTime: 12.4, sound: 'pop', gain: 3 }],
      typing: [{ start: 2, end: 4 }, { shot: 's2', sourceStart: 10, sourceEnd: 12 }],
      duck: [{ start: 8, end: 10 }],
      screenSounds: true,
    });
    expect(errors).toEqual([]);
    expect(score?.effects).toEqual([{ time: 1.5, sound: 'click' }, { shot: 's2', sourceTime: 12.4, sound: 'pop', gain: 2 }]);
    expect(score?.typing).toHaveLength(2);
    expect(score?.duck).toEqual([{ start: 8, end: 10, amount: 0.5 }]);
    expect(score?.screenSounds).toBe(true);
  });

  it('rejects effects with no place or an unknown sound', () => {
    const { errors } = validateScore({ ...valid, effects: [{ sound: 'click' }, { time: 1, sound: 'moo' }, { time: 1, shot: 's1', sourceTime: 2, sound: 'tick' }] });
    expect(errors).toHaveLength(3);
    expect(errors[0]).toContain('either time, or shot plus sourceTime');
  });

  it('makes an effects-only track for a video with its own song', () => {
    const { score, errors } = validateScore({ style: 'none', seconds: 20, effects: [{ time: 2, sound: 'whoosh' }] });
    expect(errors).toEqual([]);
    expect(score).toMatchObject({ style: 'none', seconds: 20, sections: [] });
    const text = scoreSummary(score!, 'g2');
    expect(text).toContain('"music": {"mediaId": "g2", "start": 0, "volume": 1}');
    const bed = validateScore({ style: 'none', seconds: 20, bed: { mediaId: 'song', start: 12 } }).score!;
    expect(scoreSummary(bed, 'g3')).toContain('over the song "song" from 12 s');
    expect(validateScore({ ...valid, bed: { mediaId: 'song' } }).errors).toContain('bed is only for style "none" (effects over the user\'s song).');
    expect(validateScore({ style: 'none' }).errors[0]).toContain('needs seconds');
  });
});
