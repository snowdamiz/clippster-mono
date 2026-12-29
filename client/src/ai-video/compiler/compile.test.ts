import { describe, expect, it } from 'vitest';
import { runInNewContext } from 'node:vm';
import type { EditDocument } from '../types';
import { cameraTweens, compileDocument, originalSoundtrack, fontFace, placeShots, type CompileContext } from './compile';

const context: CompileContext = {
  gsapSrc: 'assets/vendor/gsap.min.js',
  fonts: ['assets/fonts/BebasNeue-Regular.ttf', 'assets/fonts/Roboto_Condensed-BoldItalic.ttf'],
  media: {
    m1: { src: 'assets/media/m1.mp4', kind: 'video', duration: 30, hasAudio: true },
    p1: { src: 'assets/media/p1.jpg', kind: 'photo', duration: 0, hasAudio: false },
    a1: { src: 'assets/media/a1.mp3', kind: 'audio', duration: 4, hasAudio: true },
  },
};

const shot = (
  id: string,
  overrides: Partial<EditDocument['shots'][number]> = {}
): EditDocument['shots'][number] => ({
  id,
  mediaId: 'm1',
  scene: null,
  sourceIn: 5,
  duration: 2,
  speed: 1,
  move: 'none',
  transitionIn: 'cut',
  refShot: 0,
  description: '',
  alternates: [],
  ...overrides,
});

const document: EditDocument = {
  title: 'Night <drive>',
  format: { width: 1920, height: 1080, fps: 30 },
  music: { mediaId: 'a1', start: 1, volume: 0.8 },
  clipAudio: 0,
  shots: [
    shot('s1', { move: 'push-in' }),
    shot('s2', { transitionIn: 'flash', speed: 2, sourceIn: 10 }),
    shot('s3', { mediaId: 'p1', transitionIn: 'dissolve', move: 'pan-left', refShot: null }),
    shot('s4', { transitionIn: 'dip', sourceIn: 0.1 }),
  ],
  overlays: [
    {
      id: 't1',
      lane: 'text',
      start: 0.5,
      duration: 2,
      label: "IT'S ON",
      composition: 'compositions/title.html',
      variables: { text: "IT'S ON" },
    },
    {
      id: 'g1',
      lane: 'graphics',
      start: 1.9,
      duration: 0.3,
      label: 'Flash',
      composition: 'compositions/flash.html',
      variables: {},
    },
  ],
};

describe('originalSoundtrack', () => {
  const full = { ...document, clipAudio: 1, music: null, shots: [
    shot('a', { sourceIn: 0, duration: 12, move: 'push-in' }),
    shot('b', { sourceIn: 12, duration: 18, transitionIn: 'dissolve' }),
  ] };
  it('keeps the original track through graphics, camera moves and visual transitions', () => {
    expect(originalSoundtrack(full, context, { title: '<div>Title</div>' })).toBe(context.media.m1.src);
  });
  it('respects trims, speed changes, other sources, mute, volume, music and voice', () => {
    for (const patch of [
      { clipAudio: 0 }, { clipAudio: 0.5 }, { music: document.music },
      { shots: full.shots.slice(0, 1) },
      ...[{ speed: 2 }, { sourceIn: 11 }, { mediaId: 'p1' }].map(change => ({
        shots: [full.shots[0], { ...full.shots[1], ...change }],
      })),
      { storyboard: { cues: [{}], settings: { volume: 1 } } },
    ]) expect(originalSoundtrack({ ...full, ...patch } as EditDocument, context, {})).toBeUndefined();
    expect(originalSoundtrack(full, context, { fx: '<audio src="fx.wav">' })).toBeUndefined();
  });
});

describe('fontFace', () => {
  it('derives family, weight and style from the file name', () => {
    expect(fontFace('assets/fonts/Roboto_Condensed-BoldItalic.ttf')).toBe(
      '@font-face { font-family: "Roboto Condensed"; src: url("assets/fonts/Roboto_Condensed-BoldItalic.ttf") format("truetype"); font-weight: 700; font-style: italic; }'
    );
    expect(fontFace('assets/fonts/Montserrat-Italic.ttf')).toContain(
      'font-weight: 400; font-style: italic;'
    );
    expect(fontFace('assets/fonts/BebasNeue-Regular.ttf')).toContain('font-family: "Bebas Neue";');
    expect(fontFace('assets/fonts/Roboto_SemiCondensed-Thin.ttf')).toContain(
      'font-family: "Roboto SemiCondensed"; '
    );
    expect(fontFace('assets/fonts/README.md')).toBeNull();
  });
});

describe('compileDocument', () => {
  const html = compileDocument(document, context);

  it('renders speaker-led footage full frame without reserving a card panel', () => {
    const output = compileDocument({ ...document, music: null, clipAudio: 1,
      format: { width: 1080, height: 1920, fps: 30 }, overlays: [],
      shots: [shot('speaker', { creatorLayout: { speaker: { x: .5, y: 0, width: .5, height: 1 } } })],
    }, { ...context, media: { ...context.media, m1: { ...context.media.m1, width: 1920, height: 1080 } } });
    expect(output).not.toContain('data-creator-panel="top"');
    expect(output).toContain('top:0px;width:1080px;height:1920px');
    expect(output.match(/data-has-audio="true"/g)).toHaveLength(1);
  });

  it('keeps both measured source panels visible and emits source audio only once', () => {
    const output = compileDocument({ ...document, music: null, clipAudio: 1,
      format: { width: 1080, height: 1920, fps: 30 }, overlays: [],
      shots: [shot('panels', { creatorLayout: {
        top: { x: 0, y: 0, width: .5, height: 1 },
        speaker: { x: .5, y: 0, width: .5, height: 1 },
      } })],
    }, { ...context, media: { ...context.media, m1: { ...context.media.m1, width: 1920, height: 1080 } } });
    expect(output).toContain('data-creator-panel="top"');
    expect(output).toContain('data-creator-panel="speaker"');
    expect(output).toContain('top:860px;width:1080px;height:1060px');
    expect(output.match(/data-has-audio="true"/g)).toHaveLength(1);
    expect(output.match(/data-media-start="5"/g)).toHaveLength(2);
    expect(output).toContain('left:-1080px');
  });

  it('crops a footage shot toward a reviewed speaker position', () => {
    const framed = compileDocument(
      {
        ...document,
        shots: [shot('speaker', { framing: { x: 0.75, y: 0.5, zoom: 2 } })],
        overlays: [],
      },
      context
    );
    expect(framed).toContain('transform:translate(-100%,-50%) scale(2)');
  });

  it('shows a whole differently shaped clip over a blurred copy of itself', () => {
    const html = compileDocument(
      {
        ...document,
        shots: [shot('reel', { fit: 'contain-blur', sourceIn: 3 }), shot('still', { mediaId: 'p1', fit: 'contain-blur' })],
        overlays: [],
      },
      context
    );
    const frame = html.split('\n').find((line) => line.includes('id="shot-reel-frame"'))!;
    expect(frame.indexOf('id="shot-reel-backdrop"')).toBeLessThan(frame.indexOf('id="shot-reel"'));
    expect(frame).toMatch(/<video[^>]*id="shot-reel-backdrop"[^>]*class="clip backdrop"[^>]*data-media-start="3"[^>]*muted/);
    expect(frame).toMatch(/<video[^>]*id="shot-reel"[^>]*class="clip contained"/);
    expect(html).toMatch(/<img[^>]*id="shot-still-backdrop"[^>]*class="clip backdrop"/);
    expect(html).toContain('.frame > .clip.contained { object-fit: contain; }');
    expect(compileDocument({ ...document, overlays: [] }, context)).not.toContain('backdrop"');
  });

  it('registers the root animation before the preview runtime has initialized', () => {
    const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()?.[1];
    expect(script).toBeDefined();
    const timeline = { set() {}, to() {}, fromTo() {} };
    const existing = { child: {} };
    for (const registry of [undefined, existing]) {
      const window = { __timelines: registry };
      runInNewContext(script!, { window, gsap: { timeline: () => timeline } });
      expect(window.__timelines).toHaveProperty('main', timeline);
      if (registry) expect(window.__timelines).toHaveProperty('child', existing.child);
    }
  });

  it('places shots back to back', () => {
    expect(placeShots(document).map((s) => [s.start, s.end])).toEqual([
      [0, 2],
      [2, 4],
      [4, 6],
      [6, 8],
    ]);
    expect(html).toContain(
      '<div id="root" data-composition-id="main" data-start="0" data-duration="8" data-width="1920" data-height="1080" data-fps="30">'
    );
  });

  it('emits footage with trims, rates and muted clip audio', () => {
    expect(html).toContain(
      '<video id="shot-s2" class="clip" data-slot-id="s2" data-ref-shot-id="0" data-start="2" data-duration="2" data-track-index="0" src="assets/media/m1.mp4" data-media-start="10" data-playback-rate="2" muted playsinline></video>'
    );
    expect(html).toContain(
      '<img id="shot-s3" class="clip" data-slot-id="s3" data-start="3.6" data-duration="2.4" data-track-index="0" src="assets/media/p1.jpg" alt="" />'
    );
  });

  it('compiles transitions and moves into the root timeline', () => {
    expect(html).toContain(
      'tl.fromTo("#shot-s1-frame", { scale: 1 }, { scale: 1.12, duration: 1.999, ease: "none" }, 0);'
    );
    expect(html).toContain('tl.set("#fx-flash", { opacity: 1 }, 2);');
    expect(html).toContain(
      'tl.fromTo("#shot-s3-frame", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, 3.6);'
    );
    expect(html).toContain(
      'tl.to("#fx-dip", { opacity: 1, duration: 0.25, ease: "power1.in" }, 5.75);'
    );
  });

  it('limits a dissolve to the available source pre-roll', () => {
    const limited = compileDocument(
      { ...document, shots: [shot('a'), shot('b', { transitionIn: 'dissolve', sourceIn: 0.1 })] },
      context
    );
    expect(limited).toContain(
      'data-start="1.9" data-duration="2.1" data-track-index="0" src="assets/media/m1.mp4" data-media-start="0"'
    );
  });

  it('places overlays with escaped variables and fades the song where it runs out', () => {
    expect(html).toContain(
      '<div id="ov-t1" class="overlay overlay-text" data-composition-id="title" data-composition-src="compositions/title.html" data-start="0.5" data-duration="2" data-track-index="3" data-width="1920" data-height="1080" data-variable-values="{&quot;text&quot;:&quot;IT&#39;S ON&quot;,&quot;__editorOwner&quot;:&quot;t1&quot;,&quot;__editorDuration&quot;:2}"></div>'
    );
    expect(html).toContain(
      'id="ov-g1" class="overlay overlay-graphics" data-composition-id="flash"'
    );
    expect(html).toContain(
      'ov-g1" class="overlay overlay-graphics" data-composition-id="flash" data-composition-src="compositions/flash.html" data-start="1.9" data-duration="0.3" data-track-index="2" data-width="1920" data-height="1080" data-variable-values'
    );
    expect(html).toContain(
      'data-duration="3" data-media-start="1" data-track-index="10" data-volume="1"'
    );
    expect(html).toContain(
      '{&quot;t&quot;:1.5,&quot;v&quot;:0.8},{&quot;t&quot;:3,&quot;v&quot;:0}'
    );
    expect(html).toContain('<title>Night &lt;drive&gt;</title>');
    expect(html).toContain('font-family: "Bebas Neue"');
  });

  it('mounts a scene as a full-frame composition and resolves photo variables', () => {
    const scenes = compileDocument(
      {
        ...document,
        music: null,
        shots: [
          shot('intro', {
            mediaId: null,
            scene: {
              composition: 'compositions/card.html',
              label: 'Title card',
              variables: { text: 'HELLO', screen: 'media:p1' },
            },
            refShot: null,
          }),
          shot('s2', { transitionIn: 'dissolve', sourceIn: 10 }),
        ],
        overlays: [
          {
            id: 'g1',
            lane: 'graphics',
            start: 0,
            duration: 1,
            label: 'Shine',
            composition: 'compositions/shine.html',
            variables: { image: 'media:p1' },
          },
        ],
      },
      context
    );
    expect(scenes).toContain(
      '<div id="shot-intro-frame" class="frame"><div id="shot-intro" class="clip" data-slot-id="intro" data-composition-id="card" data-composition-src="compositions/card.html" data-start="0" data-duration="2" data-track-index="0" data-width="1920" data-height="1080" data-variable-values="{&quot;text&quot;:&quot;HELLO&quot;,&quot;screen&quot;:&quot;assets/media/p1.jpg&quot;,&quot;__editorOwner&quot;:&quot;intro&quot;,&quot;__editorDuration&quot;:2}"></div></div>'
    );
    expect(scenes).toContain(
      'data-variable-values="{&quot;image&quot;:&quot;assets/media/p1.jpg&quot;,&quot;__editorOwner&quot;:&quot;g1&quot;,&quot;__editorDuration&quot;:1}"'
    );
    expect(scenes).toContain(
      'tl.fromTo("#shot-s2-frame", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, 1.6);'
    );
  });

  it('is deterministic', () => {
    expect(compileDocument(document, context)).toBe(html);
    expect(html).toMatchSnapshot();
  });
});

describe('cameraTweens', () => {
  const frame = { width: 1920, height: 1080 };
  it('centres the keyed point at its zoom and eases between keys', () => {
    const tweens = cameraTweens('#shot-s1', [
      { at: 0, x: 0.5, y: 0.5, zoom: 1 },
      { at: 1, x: 0.75, y: 0.25, zoom: 2, ease: 'snap' },
      { at: 2, x: 0.75, y: 0.25, zoom: 2 },
    ], 4, 3, frame, { width: 1920, height: 1080 }, undefined);
    expect(tweens).toEqual([
      'tl.set("#shot-s1", { x: 0, y: 0, scale: 1, transformOrigin: "0 0" }, 4);',
      // (0.75, 0.25) of a 1920×1080 frame at 2×: x = 960 − 2·1440 = −1920, y = 540 − 2·270 = 0.
      'tl.to("#shot-s1", { x: -1920, y: 0, scale: 2, duration: 1, ease: "power3.out" }, 4);',
      'tl.to("#shot-s1", { x: -1920, y: 0, scale: 2, duration: 1, ease: "power2.inOut" }, 5);',
    ]);
  });

  it('never shows past the edge of a clip that covers the frame', () => {
    const [set] = cameraTweens('#c', [{ at: 0, x: 1, y: 1, zoom: 2 }], 0, 2, frame, { width: 1920, height: 1080 }, undefined);
    // The bottom-right corner can only be framed as far as the clip's own corner.
    expect(set).toBe('tl.set("#c", { x: -1920, y: -1080, scale: 2, transformOrigin: "0 0" }, 0);');
  });

  it('maps source points through the cover crop of a differently shaped clip', () => {
    // A 1080×1920 vertical clip covering a 1920×1080 frame is scaled to 1920×3413 and centred.
    const [set] = cameraTweens('#c', [{ at: 0, x: 0.5, y: 0.5, zoom: 1.5 }], 0, 2, frame, { width: 1080, height: 1920 }, undefined);
    expect(set).toBe('tl.set("#c", { x: -480, y: -270, scale: 1.5, transformOrigin: "0 0" }, 0);');
  });

  it('compiles a keyed camera onto the footage, starting with a dissolve', () => {
    const html = compileDocument(
      { ...document, shots: [shot('s1'), shot('s2', { transitionIn: 'dissolve', camera: [{ at: 0, x: 0.5, y: 0.5, zoom: 1 }, { at: 1, x: 0.5, y: 0.5, zoom: 1.5 }] })] },
      { ...context, media: { ...context.media, m1: { ...context.media.m1, width: 1920, height: 1080 } } }
    );
    expect(html).toContain('<div id="shot-s2-cam" class="cam"><video');
    expect(html).toContain('tl.set("#shot-s2-cam", { x: 0, y: 0, scale: 1, transformOrigin: "0 0" }, 1.6);');
    expect(html).toContain('tl.to("#shot-s2-cam", { x: -480, y: -270, scale: 1.5, duration: 1, ease: "power2.inOut" }, 2);');
  });
});

describe('marks', () => {
  const media = { ...context.media, m1: { ...context.media.m1, width: 1920, height: 1080 } };
  it('draws highlights, click ripples, callouts and a cursor in the clip layer, hidden outside their time', () => {
    const html = compileDocument(
      {
        ...document,
        shots: [
          shot('s1'),
          shot('s2', {
            marks: [
              { type: 'highlight', at: 0.2, duration: 1, x: 0.25, y: 0.5, w: 0.5, h: 0.25, dim: true },
              { type: 'click', at: 0.5, duration: 0.6, x: 0.5, y: 0.5, color: '#FF3366' },
              { type: 'callout', at: 0.6, duration: 1, x: 0.5, y: 0.5, text: 'Plan <first>', side: 'bottom' },
              { type: 'cursor', at: 0, duration: 1.5, x: 0.1, y: 0.1, path: [{ at: 0, x: 0.1, y: 0.1 }, { at: 0.5, x: 0.5, y: 0.5 }], clicks: [0.5] },
            ],
          }),
        ],
      },
      { ...context, media }
    );
    expect(html).toContain('<div id="shot-s2-cam" class="cam"><video');
    expect(html).toContain('class="mark mark-box dim" style="left:480px;top:540px;width:960px;height:270px;--c:#5B8CFF;--k:1"');
    expect(html).toContain('class="mark mark-click" style="left:960px;top:540px;--c:#FF3366;--k:1"');
    expect(html).toContain('Plan &lt;first&gt;</div>');
    expect(html).toContain('tl.set("#shot-s2-mark-1", { opacity: 0 }, 0);');
    expect(html).toContain('immediateRender: false }, 2.5);');
    expect(html).toContain('tl.to("#shot-s2-mark-3", { x: 960, y: 540, duration: 0.5, ease: "power2.inOut" }, 2);');
    expect(html).toContain('.mark-callout.side-bottom');
  });

  it('sizes marks for the camera zoom and keeps edge callouts inside', () => {
    const html = compileDocument(
      { ...document, shots: [shot('s1', { camera: [{ at: 0, x: 0.9, y: 0.1, zoom: 2 }], marks: [{ type: 'callout', at: 0.2, duration: 1, x: 0.92, y: 0.1, text: 'New project', side: 'bottom' }] })] },
      { ...context, media }
    );
    expect(html).toContain('class="mark mark-callout side-bottom align-end"');
    expect(html).toContain('--k:0.5');
  });

  it('leaves documents without camera or marks unchanged', () => {
    expect(compileDocument(document, context)).not.toContain('class="cam"');
    expect(compileDocument(document, context)).not.toContain('.mark {');
  });
});
