import { it, expect } from 'vitest';
import {
  arrange,
  defaults,
  publicBrief,
  voiceIssues,
  duckPoints,
  styles,
  type VoiceFile,
} from './production';
import { compileDocument } from '../compiler/compile';
import { finalAgentDocument } from '../agent/finalDocument';
import type { VideoPlan, EditDocument } from '../types';
const file: VoiceFile = {
  duration: 2,
  src: 'assets/voice/' + 'a'.repeat(64) + '.wav',
  wav: 'private',
};
const plan: VideoPlan = {
  title: 'Demo',
  seconds: 6,
  beats: [
    { what: 'Reveal', kind: 'scene', seconds: 1, narration: 'Hello' },
    { what: 'Hold', kind: 'scene', seconds: 5 },
  ],
};
const settings = { ...defaults, voice: 'af_heart' as const, pronunciation: 'secret=private' };
const storyboard = arrange(plan, settings, [file, null]);
const doc = {
  title: plan.title,
  storyboard,
  format: { width: 1920, height: 1080, fps: 30 },
  music: null,
  shots: [
    {
      id: 'intro',
      duration: 6,
      scene: { composition: 'compositions/demo.html', variables: {}, label: 'Demo' },
    },
  ],
  overlays: [],
} as unknown as EditDocument;
it('keeps the approved duration, measured speech and the local-only settings separate', () => {
  expect(Object.keys(styles)).toHaveLength(14);
  expect(storyboard.beats[0].seconds).toBeGreaterThan(2);
  expect(storyboard.beats.reduce((sum, b) => sum + b.seconds, 0)).toBeCloseTo(6);
  expect(plan.beats[0].seconds).toBe(1);
  expect(storyboard.cues[0].wav).toBeUndefined();
  const brief = JSON.stringify(publicBrief(storyboard));
  expect(brief).toContain('Hello');
  expect(brief).not.toMatch(/secret|private|assets/);
  expect(voiceIssues(doc)).toEqual([]);
  expect(() => arrange(plan, settings, [{ ...file, duration: 8 }])).toThrow(/Shorten/);
  expect(() => arrange(plan, settings, [null, null])).toThrow(/missing/);
  expect(() => arrange(plan, { ...settings, voice: 'upload' }, [{ ...file, duration: 8 }])).toThrow(
    /Extend/
  );
  expect(arrange(plan, defaults, []).cues).toEqual([]);
});
it('preserves voice during final validation and compilation and rejects truncated audio', () => {
  const final = finalAgentDocument(doc, { 'compositions/demo.html': 'ok' }, [], 30);
  const html = compileDocument(final, { gsapSrc: 'assets/gsap.js', media: {}, fonts: [] });
  expect(html).toContain(file.src);
  expect(html).toContain('data-timeline-role="voiceover"');
  expect(voiceIssues({ ...doc, shots: [{ ...doc.shots[0], duration: 1 }] })).toHaveLength(1);
  expect(() => arrange(plan, settings, [{ ...file, src: '../malformed' }, null])).toThrow();
});
it('ducks through adjacent lines without jumping back to full volume or losing the tail fade', () => {
  const cue = storyboard.cues[0];
  const points = duckPoints([cue, { ...cue, start: 2.2 }], 6, 1, 1);
  expect(points.filter((p) => p.t >= cue.start && p.t <= 4.2).every((p) => p.v === 0.22)).toBe(
    true
  );
  expect(points[points.length - 1]).toEqual({ t: 6, v: 0 });
  expect(points.every((p, i) => !i || p.t > points[i - 1].t)).toBe(true);
});
