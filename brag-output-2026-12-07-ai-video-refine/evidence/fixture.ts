/** Documented fixture state for the AI-video refinement film. Fictional subject; no user media. */
import type { EditDocument, MediaItem } from './ai-video/types';

export const media: MediaItem[] = [
  {
    id: 'm1',
    name: 'Lantern Tide — sub-10 attempt',
    kind: 'video',
    path: 'fixture://lantern-tide-sub10.mp4',
    duration: 222,
    width: 1920,
    height: 1080,
    hasAudio: true,
    contentHash: 'fixture-m1',
  },
  {
    id: 'm2',
    name: 'Beacon (stream bed)',
    kind: 'audio',
    path: 'fixture://beacon-stream-bed.mp3',
    duration: 48,
    width: 0,
    height: 0,
    hasAudio: true,
    contentHash: 'fixture-m2',
  },
];

const vars = (list: Array<Record<string, string>>) =>
  JSON.stringify(list).replace(/'/g, '&#39;');

/** Composition files as the agent writes them: a declared variable list on the root element. */
export const files: Record<string, string> = {
  'compositions/title-card.html': `<!doctype html>
<html data-composition-variables='${vars([
    { id: 'headline', type: 'string', label: 'Headline', default: 'Headline' },
    { id: 'kicker', type: 'string', label: 'Kicker', default: 'Kicker' },
    { id: 'accent', type: 'color', label: 'Accent', default: '#FF6B00' },
  ])}'>
<body><div id="root" data-composition-id="title-card">
  <div id="kicker"></div><h1 id="headline"></h1><div id="rule"></div>
</div></body></html>`,
  'compositions/end-card.html': `<!doctype html>
<html data-composition-variables='${vars([
    { id: 'headline', type: 'string', label: 'Time', default: '0:00' },
    { id: 'subline', type: 'string', label: 'Subline', default: 'Subline' },
    { id: 'accent', type: 'color', label: 'Accent', default: '#FFD23F' },
  ])}'>
<body><div id="root" data-composition-id="end-card">
  <div id="subline"></div><h1 id="headline"></h1>
</div></body></html>`,
};

export const before: EditDocument = {
  title: 'Lantern Tide — sub-10 recap',
  format: { width: 1920, height: 1080, fps: 30 },
  music: { mediaId: 'm2', start: 0, volume: 0.6 },
  clipAudio: 0.8,
  shots: [
    {
      id: 's1',
      mediaId: null,
      scene: {
        composition: 'compositions/title-card.html',
        label: 'Title card',
        variables: {
          headline: 'Every great climb begins with one small step toward the light',
          kicker: 'LANTERN TIDE · ANY%',
          accent: '#FF6B00',
        },
      },
      sourceIn: 0,
      duration: 3,
      speed: 1,
      move: 'none',
      transitionIn: 'cut',
      refShot: null,
      description: 'Title over the storm',
      alternates: [],
    },
    {
      id: 's2',
      mediaId: 'm1',
      scene: null,
      sourceIn: 12,
      duration: 3.5,
      speed: 1,
      move: 'push-in',
      transitionIn: 'cut',
      refShot: null,
      description: 'Storm stairs climb',
      alternates: [],
    },
    {
      id: 's3',
      mediaId: 'm1',
      scene: null,
      sourceIn: 140,
      duration: 4.5,
      speed: 1,
      move: 'pan-right',
      transitionIn: 'cut',
      refShot: null,
      description: 'Gallery ledge near-fall',
      alternates: [{ mediaId: 'm1', sourceIn: 151, description: 'Second ledge slip, closer' }],
    },
    {
      id: 's4',
      mediaId: 'm1',
      scene: null,
      sourceIn: 208,
      duration: 3,
      speed: 1,
      move: 'punch',
      transitionIn: 'flash',
      refShot: null,
      description: 'Final jump to the lantern',
      alternates: [],
    },
    {
      id: 's5',
      mediaId: null,
      scene: {
        composition: 'compositions/end-card.html',
        label: 'End card',
        variables: { headline: '9:58.41', subline: 'NEW PERSONAL BEST', accent: '#FFD23F' },
      },
      sourceIn: 0,
      duration: 3,
      speed: 1,
      move: 'none',
      transitionIn: 'flash',
      refShot: null,
      description: 'Final time',
      alternates: [],
    },
  ],
  overlays: [],
};
