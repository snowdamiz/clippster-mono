import { duckPoints,voiceIssues } from '../director/production';
import { MEDIA_REF } from '../director/validate';
import { kitCss, kitScript } from './kit';
import type { CameraKey, EditDocument, EditShot, MediaKind, ShotMark, VariableValue } from '../types';

/** Visual-only edits can reuse the entire original soundtrack, including across shot boundaries. */
export function originalSoundtrack(
  document: EditDocument,
  context: CompileContext,
  files: Record<string, string>
): string | undefined {
  const { shots, storyboard, music } = document;
  if (document.clipAudio !== 1 || (music && music.volume > 0) ||
      (storyboard?.cues.length && storyboard.settings.volume > 0)) return;
  const id = shots[0]?.mediaId;
  const media = id && context.media[id];
  if (!media || media.kind !== 'video' || !media.hasAudio || !media.src) return;

  // A nested composition can contribute sound independently of the main timeline.
  if (Object.values(files).some(html => /<audio\b|data-has-audio\s*=\s*["']?true/i.test(html))) return;

  let cursor = 0;
  for (const shot of shots) {
    if (shot.scene || shot.mediaId !== id || shot.speed !== 1 ||
        Math.abs(shot.sourceIn - cursor) > 0.0005) return;
    cursor += shot.duration;
  }
  // Documents are stored to millisecond precision. Never extend a trimmed edit.
  if (Math.abs(cursor - media.duration) <= 0.0005) return media.src;
}

/** Linked media as the compiled project sees it. */
export interface CompileMedia {
  width?: number;
  height?: number;
  /** Project-relative `src` from `linkMedia`. */
  src: string;
  kind: MediaKind;
  duration: number;
  hasAudio: boolean;
}

export interface CompileContext {
  media: Record<string, CompileMedia>;
  /** Project-relative font files, `assets/fonts/Family_Sub-Style.ttf`. */
  fonts: string[];
  gsapSrc: string;
}

export interface PlacedShot {
  id: string;
  start: number;
  end: number;
}

export const DISSOLVE_SECONDS = 0.4;
export const DIP_HALF_SECONDS = 0.25;
export const FLASH_SECONDS = 0.2;
const MUSIC_FADE_SECONDS = 1.5;
const SHAKE_OFFSETS: Array<[number, number]> = [
  [14, -9],
  [-11, 7],
  [9, 12],
  [-13, -6],
  [7, -11],
  [-6, 9],
  [4, -4],
  [0, 0],
];
const FONT_WEIGHTS: Record<string, number> = {
  Thin: 100,
  ExtraLight: 200,
  Light: 300,
  Regular: 400,
  Medium: 500,
  SemiBold: 600,
  Bold: 700,
  ExtraBold: 800,
  Black: 900,
};

const num = (value: number) => String(Math.round(value * 1000) / 1000);

function framingStyle(framing: EditShot['framing']): string | null {
  if (!framing || framing.zoom <= 1) return null;
  const zoom = framing.zoom;
  const offset = (focus: number) => num(Math.max(1 - zoom, Math.min(0, 0.5 - zoom * focus)) * 100);
  return `transform:translate(${offset(framing.x)}%,${offset(framing.y)}%) scale(${num(zoom)});transform-origin:top left`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function attributes(values: Attributes): string {
  return Object.entries(values)
    .filter(
      (entry): entry is [string, string | number | true] =>
        entry[1] !== null && entry[1] !== undefined && entry[1] !== false
    )
    .map(([key, value]) =>
      value === true
        ? key
        : `${key}="${escapeHtml(typeof value === 'number' ? num(value) : value)}"`
    )
    .join(' ');
}

/** `@font-face` for a bundled file named `BaseFamily_Variant-WeightItalic.ttf` ("BebasNeue", "Roboto_SemiCondensed"). */
export function fontFace(path: string): string | null {
  const match = /([^/\\]+)-([A-Za-z]+)\.(ttf|otf|woff2?)$/.exec(path);
  if (!match) return null;
  const [base, ...variants] = match[1].split('_');
  const family = [base.replace(/([a-z])([A-Z])/g, '$1 $2'), ...variants].join(' ');
  const italic = match[2].endsWith('Italic');
  const weightName = match[2].replace(/Italic$/, '') || 'Regular';
  const weight = FONT_WEIGHTS[weightName];
  if (!weight) return null;
  const format = { ttf: 'truetype', otf: 'opentype', woff: 'woff', woff2: 'woff2' }[match[3]];
  return `@font-face { font-family: "${family}"; src: url("${path}") format("${format}"); font-weight: ${weight}; font-style: ${italic ? 'italic' : 'normal'}; }`;
}

export function placeShots(document: Pick<EditDocument, 'shots'>): PlacedShot[] {
  let cursor = 0;
  return document.shots.map((shot) => {
    const start = cursor;
    cursor = Math.round((cursor + shot.duration) * 1000) / 1000;
    return { id: shot.id, start, end: cursor };
  });
}

export function compositionId(path: string): string {
  return path.replace(/^compositions\//, '').replace(/\.html$/, '');
}

/** Seconds the incoming shot can fade in over the previous one, limited by both shots and its source pre-roll. */
function dissolveOverlap(
  previous: EditShot,
  shot: EditShot,
  media: CompileMedia | undefined,
  fps: number
): number {
  const preRoll =
    shot.scene || media?.kind === 'photo' ? Number.POSITIVE_INFINITY : shot.sourceIn / shot.speed;
  const overlap = Math.min(DISSOLVE_SECONDS, previous.duration / 2, shot.duration / 2, preRoll);
  const frames = Math.floor(overlap * fps);
  return frames >= 1 ? frames / fps : 0;
}

function moveTweens(
  target: string,
  move: EditShot['move'],
  start: number,
  duration: number
): string[] {
  const at = num(start);
  const span = num(Math.max(duration - 0.001, 0.001));
  switch (move) {
    case 'push-in':
      return [
        `tl.fromTo("${target}", { scale: 1 }, { scale: 1.12, duration: ${span}, ease: "none" }, ${at});`,
      ];
    case 'pull-out':
      return [
        `tl.fromTo("${target}", { scale: 1.12 }, { scale: 1, duration: ${span}, ease: "none" }, ${at});`,
      ];
    case 'pan-left':
      return [
        `tl.fromTo("${target}", { scale: 1.15, xPercent: 5 }, { scale: 1.15, xPercent: -5, duration: ${span}, ease: "none" }, ${at});`,
      ];
    case 'pan-right':
      return [
        `tl.fromTo("${target}", { scale: 1.15, xPercent: -5 }, { scale: 1.15, xPercent: 5, duration: ${span}, ease: "none" }, ${at});`,
      ];
    case 'punch':
      return [
        `tl.fromTo("${target}", { scale: 1.25 }, { scale: 1, duration: ${num(Math.min(0.3, duration))}, ease: "power3.out" }, ${at});`,
      ];
    case 'shake': {
      const step = Math.min(0.06, duration / SHAKE_OFFSETS.length);
      return [
        `tl.set("${target}", { scale: 1.06 }, ${at});`,
        ...SHAKE_OFFSETS.map(
          ([x, y], i) =>
            `tl.to("${target}", { x: ${x}, y: ${y}, duration: ${num(step)}, ease: "none" }, ${num(start + i * step)});`
        ),
      ];
    }
    default:
      return [];
  }
}

const CAMERA_EASE: Record<NonNullable<CameraKey['ease']>, string> = {
  smooth: 'power2.inOut',
  snap: 'power3.out',
  linear: 'none',
};

/**
 * GSAP tweens for a keyed camera on a footage clip. Each key centres a point of the source frame
 * (0–1) at a zoom; the transform is clamped so the frame never shows past the clip's edges (when
 * the clip covers the frame). The clip scales from its top-left corner.
 */
/** Where a clip's picture sits inside the frame (cover crops it; contain-blur letterboxes it). */
export function contentBox(
  frame: { width: number; height: number },
  source: { width?: number; height?: number },
  fit: EditShot['fit']
) {
  const W = frame.width;
  const H = frame.height;
  const sw = source.width || W;
  const sh = source.height || H;
  const scale = fit === 'contain-blur' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return { W, H, dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
}

export function cameraTweens(
  target: string,
  keys: CameraKey[],
  start: number,
  duration: number,
  frame: { width: number; height: number },
  source: { width?: number; height?: number },
  fit: EditShot['fit'],
  setAt = start
): string[] {
  const { W, H, dw, dh, ox, oy } = contentBox(frame, source, fit);
  const clamp = (value: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), value));
  const pose = (key: CameraKey) => {
    const px = ox + key.x * dw;
    const py = oy + key.y * dh;
    const z = key.zoom;
    const x = clamp(W / 2 - z * px, W - z * (ox + dw), -z * ox);
    const y = clamp(H / 2 - z * py, H - z * (oy + dh), -z * oy);
    return `x: ${num(x)}, y: ${num(y)}, scale: ${num(z)}`;
  };
  const tweens = [`tl.set("${target}", { ${pose(keys[0])}, transformOrigin: "0 0" }, ${num(setAt)});`];
  for (let i = 1; i < keys.length; i++) {
    const from = Math.min(keys[i - 1].at, duration);
    const to = Math.min(keys[i].at, duration);
    if (to <= from) continue;
    tweens.push(
      `tl.to("${target}", { ${pose(keys[i])}, duration: ${num(to - from)}, ease: "${CAMERA_EASE[keys[i].ease ?? 'smooth']}" }, ${num(start + from)});`
    );
  }
  return tweens;
}

const MARK_COLOR = '#5B8CFF';
const CURSOR_SVG =
  '<svg viewBox="0 0 28 40" width="28" height="40"><path d="M2 2 L2 32 L10 25 L15 37 L21 34 L16 23 L26 23 Z" fill="#111" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>';

/** The camera's zoom at `t` seconds into the shot (linear between keys; 1 with no camera). */
export function zoomAt(camera: CameraKey[] | undefined, t: number): number {
  if (!camera?.length) return 1;
  if (t <= camera[0].at) return camera[0].zoom;
  for (let i = 1; i < camera.length; i++) {
    const a = camera[i - 1];
    const b = camera[i];
    if (t <= b.at) return a.zoom + ((b.zoom - a.zoom) * (t - a.at)) / Math.max(1e-6, b.at - a.at);
  }
  return camera[camera.length - 1].zoom;
}

/**
 * Markup and tweens for annotations drawn on a clip, positioned in its content box. Marks zoom
 * with the camera, so line widths, ring and text sizes are divided by the zoom at each mark's
 * start to look the same size on screen.
 */
export function markLayer(
  shotId: string,
  marks: ShotMark[],
  start: number,
  frame: { width: number; height: number },
  source: { width?: number; height?: number },
  fit: EditShot['fit'],
  camera?: CameraKey[]
): { html: string; tweens: string[] } {
  const { dw, dh, ox, oy } = contentBox(frame, source, fit);
  const px = (x: number) => ox + x * dw;
  const py = (y: number) => oy + y * dh;
  const html: string[] = [];
  const tweens: string[] = [];
  const fadeOut = (id: string, mark: ShotMark) => {
    const out = Math.min(0.2, mark.duration / 3);
    tweens.push(`tl.to("#${id}", { opacity: 0, duration: ${num(out)}, ease: "power1.in" }, ${num(start + mark.at + mark.duration - out)});`);
  };
  marks.forEach((mark, index) => {
    const id = `shot-${shotId}-mark-${index}`;
    const color = mark.color ?? MARK_COLOR;
    const k = num(1 / zoomAt(camera, mark.at + 0.15));
    const at = num(start + mark.at);
    tweens.push(`tl.set("#${id}", { opacity: 0 }, 0);`);
    if (mark.type === 'highlight') {
      html.push(`<div ${attributes({ id, class: `mark mark-box${mark.dim ? ' dim' : ''}`, style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;width:${num(mark.w! * dw)}px;height:${num(mark.h! * dh)}px;--c:${color};--k:${k}` })}></div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: ${num(Math.min(0.25, mark.duration / 3))}, ease: "power2.out", immediateRender: false }, ${at});`);
      fadeOut(id, mark);
    } else if (mark.type === 'click') {
      html.push(`<div ${attributes({ id, class: 'mark mark-click', style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;--c:${color};--k:${k}` })}></div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 1, scale: 0.3 }, { opacity: 0, scale: 1.6, duration: ${num(Math.min(0.6, mark.duration))}, ease: "power2.out", immediateRender: false }, ${at});`);
    } else if (mark.type === 'callout') {
      const offset = { top: 'y: 12', bottom: 'y: -12', left: 'x: 12', right: 'x: -12' }[mark.side ?? 'top'];
      // Above or below a point near an edge, the pill grows toward the middle instead of off-frame.
      const side = mark.side ?? 'top';
      const align = side === 'top' || side === 'bottom' ? (mark.x > 0.7 ? ' align-end' : mark.x < 0.3 ? ' align-start' : '') : '';
      html.push(`<div ${attributes({ id, class: `mark mark-callout side-${side}${align}`, style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;--c:${color};--k:${k}` })}>${escapeHtml(mark.text ?? '')}</div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 0, ${offset} }, { opacity: 1, x: 0, y: 0, duration: ${num(Math.min(0.3, mark.duration / 3))}, ease: "power3.out", immediateRender: false }, ${at});`);
      fadeOut(id, mark);
    } else if (mark.type === 'cursor' && mark.path) {
      const [first, ...rest] = mark.path;
      html.push(`<div ${attributes({ id, class: 'mark mark-cursor', style: `--k:${k}` })}>${CURSOR_SVG}</div>`);
      tweens.push(`tl.set("#${id}", { opacity: 1, x: ${num(px(first.x))}, y: ${num(py(first.y))} }, ${at});`);
      let previous = first;
      for (const point of rest) {
        const span = point.at - previous.at;
        if (span > 0)
          tweens.push(`tl.to("#${id}", { x: ${num(px(point.x))}, y: ${num(py(point.y))}, duration: ${num(span)}, ease: "power2.inOut" }, ${num(start + previous.at)});`);
        previous = point;
      }
      for (const click of mark.clicks ?? []) {
        tweens.push(`tl.to("#${id}", { scale: 0.82, duration: 0.07, ease: "power1.out" }, ${num(start + click)});`);
        tweens.push(`tl.to("#${id}", { scale: 1, duration: 0.12, ease: "power1.out" }, ${num(start + click + 0.07)});`);
      }
      fadeOut(id, mark);
    }
  });
  return { html: html.join(''), tweens };
}

const MARK_CSS = [
  '.frame > .cam { position: absolute; inset: 0; }',
  '.cam > .clip { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }',
  '.cam > .clip.contained { object-fit: contain; }',
  '.mark { position: absolute; opacity: 0; pointer-events: none; --k: 1; }',
  '.mark-box { border: calc(4px * var(--k)) solid var(--c); border-radius: calc(14px * var(--k)); box-shadow: 0 0 0 calc(2px * var(--k)) rgba(0,0,0,0.35), 0 0 calc(28px * var(--k)) var(--c); }',
  '.mark-box.dim { box-shadow: 0 0 0 9999px rgba(0,0,0,0.5), 0 0 calc(28px * var(--k)) var(--c); }',
  '.mark-click { width: calc(64px * var(--k)); height: calc(64px * var(--k)); translate: -50% -50%; border: calc(4px * var(--k)) solid var(--c); border-radius: 50%; box-shadow: 0 0 calc(18px * var(--k)) var(--c); }',
  '.mark-callout { padding: calc(10px * var(--k)) calc(18px * var(--k)); border-radius: 999px; background: rgba(12,12,18,0.9); border: calc(2px * var(--k)) solid var(--c); color: #fff; font: 600 calc(30px * var(--k))/1.2 var(--kit-body); white-space: nowrap; }',
  '.mark-callout.side-top { translate: -50% calc(-100% - 20px * var(--k)); }',
  '.mark-callout.side-bottom { translate: -50% calc(20px * var(--k)); }',
  '.mark-callout.side-top.align-end { translate: calc(-100% + 24px * var(--k)) calc(-100% - 20px * var(--k)); }',
  '.mark-callout.side-bottom.align-end { translate: calc(-100% + 24px * var(--k)) calc(20px * var(--k)); }',
  '.mark-callout.side-top.align-start { translate: calc(-24px * var(--k)) calc(-100% - 20px * var(--k)); }',
  '.mark-callout.side-bottom.align-start { translate: calc(-24px * var(--k)) calc(20px * var(--k)); }',
  '.mark-callout.side-left { translate: calc(-100% - 20px * var(--k)) -50%; }',
  '.mark-callout.side-right { translate: calc(20px * var(--k)) -50%; }',
  '.mark-cursor { left: 0; top: 0; transform-origin: 2px 2px; scale: var(--k); filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5)); }',
];

type Attributes = Record<string, string | number | boolean | null | undefined>;

/** Attributes that mount a composition, with `media:<id>` variables resolved to the linked file. */
function placementAttributes(
  composition: string,
  variables: Record<string, VariableValue>,
  timing: Attributes,
  format: EditDocument['format'],
  context: CompileContext
): Attributes {
  const resolved = Object.fromEntries(
    Object.entries(variables).map(([key, value]) => {
      const ref = typeof value === 'string' ? MEDIA_REF.exec(value) : null;
      return [key, ref ? (context.media[ref[1]]?.src ?? '') : value];
    })
  );
  return {
    'data-composition-id': compositionId(composition),
    'data-composition-src': composition,
    ...timing,
    'data-width': format.width,
    'data-height': format.height,
    'data-variable-values': Object.keys(resolved).length ? JSON.stringify(resolved) : null,
  };
}

/** Compile an edit document into the project's root `index.html`. */

export function compileDocument(document: EditDocument, context: CompileContext): string {
  const { width, height, fps } = document.format;
  const placed = placeShots(document);
  const total = placed.length ? placed[placed.length - 1].end : 0;
  const elements: string[] = [];
  let usesMarks = false;
  const tweens: string[] = [
    'tl.set("#fx-flash", { opacity: 0 }, 0);',
    'tl.set("#fx-dip", { opacity: 0 }, 0);',
  ];

  document.shots.forEach((shot, index) => {
    const media = shot.mediaId ? context.media[shot.mediaId] : undefined;
    const { start } = placed[index];
    const frame = `#shot-${shot.id}-frame`;
    const previous = index > 0 ? document.shots[index - 1] : null;
    const overlap =
      previous && shot.transitionIn === 'dissolve'
        ? dissolveOverlap(previous, shot, media, fps)
        : 0;
    const clipStart = start - overlap;
    const clipDuration = shot.duration + overlap;
    const identity = {
      id: `shot-${shot.id}`,
      class: 'clip',
      'data-slot-id': shot.id,
      'data-ref-shot-id': shot.refShot,
    };
    const timing = {
      'data-start': clipStart,
      'data-duration': clipDuration,
      'data-track-index': 0,
    };
    const source = {
      ...identity,
      ...timing,
      src: media?.src ?? '',
      style: framingStyle(shot.framing),
    };
    const panelLayout = shot.creatorLayout && media && !shot.scene
      ? (shot.creatorLayout.top ? ['top', 'speaker'] as const : ['speaker'] as const).map(role => {
          if (!media.width || !media.height) throw new Error(`Missing source dimensions for panel layout on ${shot.id}`);
          const crop = shot.creatorLayout![role]!;
          const panelWidth = document.format.width;
          const seam = shot.creatorLayout!.top ? Math.round(document.format.height * 860 / 1920) : 0;
          const panelHeight = role === 'top' ? seam : document.format.height - seam;
          const scale = Math.max(panelWidth / (crop.width * media.width), panelHeight / (crop.height * media.height));
          const width = media.width * scale;
          const height = media.height * scale;
          const left = (panelWidth - crop.width * width) / 2 - crop.x * width;
          const top = (panelHeight - crop.height * height) / 2 - crop.y * height;
          const panelSource = {
            ...timing, id: `shot-${shot.id}-${role}`, src: media.src,
            style: `position:absolute;max-width:none;width:${num(width)}px;height:${num(height)}px;left:${num(left)}px;top:${num(top)}px`,
          };
          const element = media.kind === 'photo'
            ? `<img ${attributes({ ...panelSource, alt: '' })} />`
            : `<video ${attributes({ ...panelSource,
                'data-media-start': Math.max(0, shot.sourceIn - overlap * shot.speed),
                'data-playback-rate': shot.speed !== 1 ? shot.speed : null,
                ...(role === 'speaker' && document.clipAudio > 0 && media.hasAudio
                  ? { 'data-has-audio': 'true', 'data-volume': document.clipAudio }
                  : { muted: true }), playsinline: true,
              })}></video>`;
          return `<div data-creator-panel="${role}" style="position:absolute;overflow:hidden;left:0;top:${role === 'top' ? 0 : seam}px;width:${panelWidth}px;height:${panelHeight}px">${element}</div>`;
        }).join('')
      : null;
    const backdrop = shot.fit === 'contain-blur' && media && !shot.scene && !panelLayout
      ? media.kind === 'photo'
        ? `<img ${attributes({ ...timing, id: `shot-${shot.id}-backdrop`, class: 'clip backdrop', src: media.src, alt: '' })} />`
        : `<video ${attributes({
            ...timing,
            id: `shot-${shot.id}-backdrop`,
            class: 'clip backdrop',
            src: media.src,
            'data-media-start': Math.max(0, shot.sourceIn - overlap * shot.speed),
            'data-playback-rate': shot.speed !== 1 ? shot.speed : null,
            muted: true,
            playsinline: true,
          })}></video>`
      : '';
    if (backdrop) source.class = 'clip contained';
    const layered = Boolean((shot.camera?.length || shot.marks?.length) && media && !shot.scene && !panelLayout);
    const marks = layered && shot.marks?.length ? markLayer(shot.id, shot.marks, start, document.format, media!, shot.fit, shot.camera) : null;
    if (marks) {
      usesMarks = true;
      tweens.push(...marks.tweens);
    }
    const footage = panelLayout
      ? `<div ${attributes({ ...identity, style: 'position:absolute;inset:0' })}>${panelLayout}</div>`
      : shot.scene
      ? `<div ${attributes({ ...identity, ...placementAttributes(shot.scene.composition, { ...shot.scene.variables, __editorOwner: shot.id, __editorDuration: shot.duration }, timing, document.format, context) })}></div>`
      : media?.kind === 'photo'
        ? `<img ${attributes({ ...source, alt: '' })} />`
        : `<video ${attributes({
            ...source,
            'data-media-start': Math.max(0, shot.sourceIn - overlap * shot.speed),
            'data-playback-rate': shot.speed !== 1 ? shot.speed : null,
            ...(document.clipAudio > 0 && media?.hasAudio
              ? { 'data-has-audio': 'true', 'data-volume': document.clipAudio }
              : { muted: true }),
            playsinline: true,
          })}></video>`;
    const clip = layered
      ? `<div id="shot-${shot.id}-cam" class="cam">${footage}${marks?.html ?? ''}</div>`
      : footage;
    if (layered) usesMarks = true;
    elements.push(`<div id="shot-${shot.id}-frame" class="frame">${backdrop}${clip}</div>`);

    if (overlap > 0) {
      tweens.push(
        `tl.fromTo("${frame}", { opacity: 0 }, { opacity: 1, duration: ${num(overlap)}, ease: "none" }, ${num(clipStart)});`
      );
    }
    if (previous && shot.transitionIn === 'flash') {
      const span = Math.min(FLASH_SECONDS, shot.duration * 0.8);
      tweens.push(`tl.set("#fx-flash", { opacity: 1 }, ${num(start)});`);
      tweens.push(
        `tl.to("#fx-flash", { opacity: 0, duration: ${num(span)}, ease: "power2.out" }, ${num(start)});`
      );
    }
    if (previous && shot.transitionIn === 'dip') {
      const half = Math.min(DIP_HALF_SECONDS, previous.duration / 2, shot.duration / 2);
      tweens.push(
        `tl.to("#fx-dip", { opacity: 1, duration: ${num(half)}, ease: "power1.in" }, ${num(start - half)});`
      );
      tweens.push(
        `tl.to("#fx-dip", { opacity: 0, duration: ${num(half)}, ease: "power1.out" }, ${num(start)});`
      );
    }
    tweens.push(...moveTweens(frame, shot.move, start, shot.duration));
    if (layered && shot.camera?.length)
      tweens.push(...cameraTweens(`#shot-${shot.id}-cam`, shot.camera, start, shot.duration, document.format, media!, shot.fit, clipStart));
  });

  const sortedOverlays = [...document.overlays].sort(
    (a, b) => a.start - b.start || a.id.localeCompare(b.id)
  );
  const overlays = sortedOverlays.map(
    (overlay) =>
      `<div ${attributes({
        id: `ov-${overlay.id}`,
        class: `overlay overlay-${overlay.lane}`,
        ...placementAttributes(
          overlay.composition,
          { ...overlay.variables, __editorOwner: overlay.id, __editorDuration: overlay.duration },
          {
            'data-start': overlay.start,
            'data-duration': overlay.duration,
            'data-track-index': overlay.lane === 'graphics' ? 2 : overlay.lane === 'text' ? 3 : overlay.lane === 'captions' ? 4 : 5,
          },
          document.format,
          context
        ),
      })}></div>`
  );

  const issue=voiceIssues(document)[0];
  if(issue)throw Error(issue);
  const cues=document.storyboard?.cues??[];
  const voice=cues.map((cue,i)=>'<audio '+attributes({
    id:'narration-'+i, 'data-timeline-role':'voiceover', 'data-start':cue.start,'data-duration':cue.duration,
    'data-track-index':11,'data-volume':document.storyboard!.settings.volume,src:cue.src
  })+'></audio>').join('\n      ');
  let music = '';
  const song = document.music ? context.media[document.music.mediaId] : undefined;
  if (document.music && song) {
    const length = Math.min(total, Math.max(0, song.duration - document.music.start));
    const fade = Math.min(MUSIC_FADE_SECONDS, length / 2);
    const volume = document.music.volume;
    const lane = {
      version: 1,
      lanes: [
        {
          target: 'volume',
          points: cues.length && document.storyboard!.settings.volume>0 ? duckPoints(cues,length,volume,fade) : [
            { t: 0, v: volume },
            { t: Number(num(length - fade)), v: volume },
            { t: Number(num(length)), v: 0 },
          ],
        },
      ],
    };
    music = `<audio ${attributes({
      id: 'music',
      'data-timeline-role': 'music',
      'data-start': 0,
      'data-duration': length,
      'data-media-start': document.music.start,
      'data-track-index': 10,
      'data-volume': 1,
      'data-automation': JSON.stringify(lane),
      src: song.src,
    })}></audio>`;
  }

  const fontFaces = context.fonts.map(fontFace).filter((rule): rule is string => !!rule);
  const indent = (lines: string[], spaces: number) =>
    lines.map((line) => ' '.repeat(spaces) + line).join('\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <title>${escapeHtml(document.title)}</title>
    <script src="${escapeHtml(context.gsapSrc)}"></script>
    <script>
${kitScript(document.style)}
    </script>
    <style>
      ${kitCss(document.style)}
${indent(fontFaces, 6)}
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: #000; }
      .frame { position: absolute; inset: 0; z-index: 1; }
      .frame > .clip { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
      .frame > .clip.backdrop { filter: blur(48px) brightness(0.5) saturate(1.2); transform: scale(1.2); }
      .frame > .clip.contained { object-fit: contain; }${usesMarks ? MARK_CSS.map((rule) => `\n      ${rule}`).join('') : ''}
      .fx { position: absolute; inset: 0; z-index: 10; pointer-events: none; opacity: 0; }
      #fx-flash { background: #fff; }
      #fx-dip { background: #000; }
      .overlay { position: absolute; inset: 0; }
      .overlay-graphics { z-index: 20; }
      .overlay-text { z-index: 30; }
      .overlay-captions { z-index: 40; }
      .overlay-sponsor { z-index: 50; }
    </style>
  </head>
  <body>
    <div ${attributes({ id: 'root', 'data-composition-id': 'main', 'data-start': 0, 'data-duration': total, 'data-width': width, 'data-height': height, 'data-fps': fps })}>
${indent(elements, 6)}
      <div id="fx-dip" class="fx"></div>
      <div id="fx-flash" class="fx"></div>
${indent(overlays, 6)}${voice?'\n      '+voice:''}${music ? `\n      ${music}` : ''}
    </div>
    <script>
      window.__timelines ??= {};
      const tl = gsap.timeline({ paused: true });
${indent(tweens, 6)}
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}
