import { describe, expect, it } from 'vitest';
import type { MediaItem } from '../types';
import { documentDuration, validateDocument, type ValidationContext } from './validate';
import { creatorLayoutIssues } from './creatorLayout';

const media: MediaItem[] = [
  {
    id: 'm1',
    name: 'drive.mp4',
    kind: 'video',
    path: 'C:/a.mp4',
    duration: 20,
    width: 1920,
    height: 1080,
    hasAudio: true,
    contentHash: 'h1',
  },
  {
    id: 'p1',
    name: 'car.jpg',
    kind: 'photo',
    path: 'C:/b.jpg',
    duration: 0,
    width: 1200,
    height: 800,
    hasAudio: false,
    contentHash: 'h2',
  },
  {
    id: 'a1',
    name: 'song.mp3',
    kind: 'audio',
    path: 'C:/c.mp3',
    duration: 30,
    width: 0,
    height: 0,
    hasAudio: true,
    contentHash: 'h3',
  },
];

const context: ValidationContext = {
  media,
  maxSeconds: 60,
  exampleShots: 10,
  files: ['compositions/title.html'],
  requireFiles: false,
};

it('validates measured playbook panels and rejects out-of-bounds regions', () => {
  const raw = base();
  const layout = { top: { x: 0, y: 0, width: .5, height: 1 }, speaker: { x: .5, y: 0, width: .5, height: 1 } };
  const input = { ...raw, format: { width: 1080, height: 1920, fps: 30 }, shots: [{ ...raw.shots[0], move: 'none', creatorLayout: layout }] };
  const valid = validateDocument(input, context);
  expect(validateDocument({ ...input, creatorSkillEditorialVersion: 2 }, context).document.creatorSkillEditorialVersion).toBe(2);
  expect(valid.errors).toEqual([]);
  expect(valid.document.shots[0].creatorLayout).toEqual(layout);
  const speakerOnly = validateDocument({ ...input, shots: [{ ...input.shots[0], creatorLayout: { speaker: layout.speaker } }] }, context);
  expect(speakerOnly.errors).toEqual([]);
  expect(creatorLayoutIssues(speakerOnly.document, 'm1')).toEqual([]);
  expect(creatorLayoutIssues(valid.document, 'm1')).toEqual([]);
  expect(creatorLayoutIssues({ ...valid.document, shots: [{ ...valid.document.shots[0], creatorLayout: undefined }] }, 'm1')[0]).toContain('center-cropped VOD');
  const invalid = validateDocument({ ...input, shots: [{ ...input.shots[0], creatorLayout: { ...layout, speaker: { ...layout.speaker, x: .9 } } }] }, context);
  expect(invalid.errors.some(error => error.includes('creatorLayout'))).toBe(true);
});

const base = () => ({
  title: 'Night drive',
  format: { width: 1920, height: 1080, fps: 30 },
  music: { mediaId: 'a1', start: 2, volume: 0.8 },
  clipAudio: 0,
  shots: [
    {
      id: 's1',
      mediaId: 'm1',
      sourceIn: 1,
      duration: 2.51,
      speed: 1,
      move: 'push-in',
      transitionIn: 'flash',
      refShot: 0,
      description: 'Hood',
    },
    {
      id: 's2',
      mediaId: 'p1',
      sourceIn: 99,
      duration: 1.5,
      speed: 3,
      move: 'pan-left',
      transitionIn: 'dissolve',
      refShot: 1,
      description: 'Photo',
    },
  ],
  overlays: [
    {
      id: 't1',
      lane: 'text',
      start: 0.5,
      duration: 2,
      label: 'old',
      composition: 'compositions/title.html',
      variables: { text: 'BUILT FOR NIGHT' },
    },
  ],
});

describe('validateDocument', () => {
  it('keeps a valid speaker crop and rejects crops outside the source frame', () => {
    const valid = base();
    const framed = validateDocument(
      { ...valid, shots: [{ ...valid.shots[0], framing: { x: 0.25, y: 0.5, zoom: 2 } }] },
      context
    );
    expect(framed.errors).toEqual([]);
    expect(framed.document.shots[0].framing).toEqual({ x: 0.25, y: 0.5, zoom: 2 });
    const invalid = validateDocument(
      { ...valid, shots: [{ ...valid.shots[0], framing: { x: 1.5, y: 0.5, zoom: 2 } }] },
      context
    );
    expect(invalid.errors.some((error) => error.includes('framing needs x and y'))).toBe(true);
  });

  it('keeps a contain-blur fit on footage and rejects it on scenes or with a crop', () => {
    const valid = base();
    const fitted = validateDocument({ ...valid, shots: [{ ...valid.shots[0], fit: 'contain-blur' }] }, context);
    expect(fitted.errors).toEqual([]);
    expect(fitted.document.shots[0].fit).toBe('contain-blur');
    expect(validateDocument({ ...valid, shots: [{ ...valid.shots[0], fit: 'cover' }] }, context).document.shots[0].fit).toBeUndefined();
    const cropped = validateDocument(
      { ...valid, shots: [{ ...valid.shots[0], fit: 'contain-blur', framing: { x: 0.5, y: 0.5, zoom: 2 } }] },
      context
    );
    expect(cropped.errors.some((error) => error.includes('not both'))).toBe(true);
    const unknown = validateDocument({ ...valid, shots: [{ ...valid.shots[0], fit: 'stretch' }] }, context);
    expect(unknown.errors.some((error) => error.includes('fit must be'))).toBe(true);
  });

  it('keeps keyed camera moves on footage and explains bad ones', () => {
    const valid = base();
    const keys = [{ at: 0, x: 0.5, y: 0.5, zoom: 1 }, { at: 0.8, x: 0.7, y: 0.3, zoom: 2.2, ease: 'snap' }, { at: 1.5, x: 0.7, y: 0.3, zoom: 2.2, ease: 'smooth' }];
    const moved = validateDocument({ ...valid, shots: [{ ...valid.shots[0], move: 'none', camera: keys }] }, context);
    expect(moved.errors).toEqual([]);
    expect(moved.document.shots[0].camera).toEqual([keys[0], keys[1], { at: 1.5, x: 0.7, y: 0.3, zoom: 2.2 }]);
    const errorsFor = (shot: Record<string, unknown>) => validateDocument({ ...valid, shots: [{ ...valid.shots[0], move: 'none', ...shot }] }, context).errors.join(' ');
    expect(errorsFor({ camera: [{ at: 0, x: 0.5, y: 0.5, zoom: 9 }] })).toContain('zoom from 1 to 4');
    expect(errorsFor({ camera: [keys[1], keys[0]] })).toContain('time order');
    expect(errorsFor({ camera: keys, framing: { x: 0.5, y: 0.5, zoom: 2 } })).toContain('not both');
    expect(errorsFor({ camera: keys, move: 'push-in' })).toContain('camera replaces move "push-in"');
    expect(errorsFor({ camera: keys, move: 'punch' })).toBe('');
  });

  it('keeps annotation marks on footage and explains bad ones', () => {
    const valid = base();
    const marks = [
      { type: 'highlight', at: 0.1, duration: 1, x: 0.1, y: 0.2, w: 0.3, h: 0.1, dim: true },
      { type: 'click', at: 0.5, duration: 5, x: 0.4, y: 0.25 },
      { type: 'callout', at: 0.5, duration: 1, x: 0.4, y: 0.25, text: '  Send it  ', side: 'right', color: '#22CC88' },
      { type: 'cursor', at: 0, duration: 2, path: [{ at: 0, x: 0.9, y: 0.9 }, { at: 0.5, x: 0.4, y: 0.25 }], clicks: [0.5] },
    ];
    const marked = validateDocument({ ...valid, shots: [{ ...valid.shots[0], marks }] }, context);
    expect(marked.errors).toEqual([]);
    const kept = marked.document.shots[0].marks!;
    expect(kept[1].duration).toBeCloseTo(marked.document.shots[0].duration - 0.5, 3); // clipped to the shot
    expect(kept[2]).toMatchObject({ text: 'Send it', side: 'right', color: '#22CC88' });
    expect(kept[3]).toMatchObject({ x: 0.9, y: 0.9, clicks: [0.5] });
    const errorsFor = (mark: Record<string, unknown>) => validateDocument({ ...valid, shots: [{ ...valid.shots[0], marks: [mark] }] }, context).errors.join(' ');
    expect(errorsFor({ type: 'highlight', at: 0, duration: 1, x: 0.8, y: 0.2, w: 0.5, h: 0.1 })).toContain('stays inside the clip');
    expect(errorsFor({ type: 'callout', at: 0, duration: 1, x: 0.5, y: 0.5 })).toContain('needs text');
    expect(errorsFor({ type: 'cursor', at: 0, duration: 1, path: [{ at: 0, x: 0, y: 0 }] })).toContain('path of 2 to 60 points');
    expect(errorsFor({ type: 'click', at: 9, duration: 1, x: 0.5, y: 0.5 })).toContain('at must be');
    expect(errorsFor({ type: 'arrow', at: 0, duration: 1, x: 0.5, y: 0.5 })).toContain('type must be one of');
  });

  it('normalises a valid document', () => {
    const { document, errors, warnings } = validateDocument(base(), context);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(document.shots[0].duration).toBe(2.5);
    expect(document.shots[0].transitionIn).toBe('cut');
    expect(document.shots[1]).toMatchObject({ sourceIn: 0, speed: 1, alternates: [] });
    expect(document.overlays[0].label).toBe('BUILT FOR NIGHT');
    expect(documentDuration(document)).toBe(4);
  });

  it('reports source overruns, bad ids, refShot and the length cap', () => {
    const input = base();
    input.shots[0].sourceIn = 19;
    input.shots[1].id = 's1';
    input.shots[1].refShot = 12;
    input.shots.push({
      id: 's3',
      mediaId: 'm1',
      sourceIn: 0,
      duration: 59,
      speed: 0.25,
      move: 'none',
      transitionIn: 'cut',
      refShot: 2,
      description: '',
    });
    const { errors } = validateDocument(input, context);
    expect(errors.some((e) => e.includes('needs 2.5 s of source from 19 s'))).toBe(true);
    expect(errors.some((e) => e.includes('"s1" is used more than once'))).toBe(true);
    expect(errors.some((e) => e.includes('refShot must be an example shot index'))).toBe(true);
    expect(errors.some((e) => e.includes('the limit is 60 s'))).toBe(true);
  });

  it('checks overlays: text variable, lanes, overlap, files and bounds', () => {
    const input = base();
    input.overlays.push(
      {
        id: 't2',
        lane: 'text',
        start: 1,
        duration: 1,
        label: 'x',
        composition: 'compositions/title.html',
        variables: {} as never,
      },
      {
        id: 'g1',
        lane: 'graphics',
        start: 3,
        duration: 5,
        label: 'Flash',
        composition: 'compositions/flash.html',
        variables: {} as never,
      }
    );
    const result = validateDocument(input, context);
    expect(result.errors).toContain(
      'overlays[1] (t2): text overlays need a non-empty "text" variable.'
    );
    expect(result.errors).toContain('Overlays t1 and t2 overlap on the text lane.');
    expect(result.errors.some((e) => e.startsWith('overlays[2] (g1): ends at 8 s'))).toBe(true);
    expect(result.warnings).toContain(
      "overlays[2] (g1): compositions/flash.html hasn't been written yet."
    );
    expect(validateDocument(input, { ...context, requireFiles: true }).errors).toContain(
      "overlays[2] (g1): compositions/flash.html doesn't exist."
    );
  });

  it('accepts designed scenes without footage and labels them', () => {
    const input = {
      ...base(),
      music: null,
      shots: [
        {
          id: 'intro',
          scene: {
            composition: 'compositions/title.html',
            variables: { text: 'LAUNCH DAY', shot: 'media:p1' },
          },
          duration: 2,
          move: 'none',
          refShot: null,
        },
        {
          id: 's1',
          mediaId: 'm1',
          sourceIn: 1,
          duration: 2,
          transitionIn: 'dissolve',
          refShot: null,
        },
      ],
    };
    const { document, errors, warnings } = validateDocument(input, { ...context, exampleShots: 0 });
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(document.shots[0]).toMatchObject({
      mediaId: null,
      scene: {
        composition: 'compositions/title.html',
        label: 'LAUNCH DAY',
        variables: { text: 'LAUNCH DAY', shot: 'media:p1' },
      },
      sourceIn: 0,
      speed: 1,
      alternates: [],
    });
    expect(document.shots[1].scene).toBeNull();
  });

  it('checks scenes: one source, files, photo references and refShot without an example', () => {
    const input = {
      ...base(),
      shots: [
        {
          id: 'a',
          mediaId: 'm1',
          scene: { composition: 'compositions/title.html', label: 'Both' },
          duration: 2,
          refShot: null,
        },
        {
          id: 'b',
          scene: {
            composition: 'compositions/card.html',
            label: 'Card',
            variables: { shot: 'media:m1' },
          },
          duration: 2,
          refShot: 0,
        },
      ],
    };
    const strict = { ...context, exampleShots: 0, requireFiles: true };
    const { errors } = validateDocument(input, strict);
    expect(errors).toContain('shots[0] (a): a shot has either a mediaId or a scene, not both.');
    expect(errors).toContain("shots[1] (b): compositions/card.html doesn't exist.");
    expect(errors).toContain(
      'shots[1] (b): variable "shot" must name one of the user\'s photos (media:<id>).'
    );
    expect(errors).toContain('shots[1] (b): refShot must be null; there is no example.');
  });

  it('drops alternates that do not fit and rejects non-audio music', () => {
    const input = base() as ReturnType<typeof base> & { music: { mediaId: string } };
    (input.shots[0] as Record<string, unknown>).alternates = [
      { mediaId: 'm1', sourceIn: 18.5, description: 'too late' },
      { mediaId: 'p1', sourceIn: 0, description: 'photo ok' },
    ];
    input.music.mediaId = 'm1';
    const { document, errors, warnings } = validateDocument(input, context);
    expect(document.shots[0].alternates).toEqual([
      { mediaId: 'p1', sourceIn: 0, description: 'photo ok' },
    ]);
    expect(warnings).toContain(
      "shots[0] (s1): dropped an alternate that doesn't fit the shot's length."
    );
    expect(errors).toContain("music.mediaId must be one of the user's songs.");
    expect(document.clipAudio).toBe(0);
  });
});
