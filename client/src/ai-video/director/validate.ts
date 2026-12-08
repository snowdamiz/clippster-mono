import {
  CAMERA_EASES,
  MARK_TYPES,
  OVERLAY_LANES,
  SHOT_FITS,
  SHOT_MOVES,
  SHOT_TRANSITIONS,
  type CameraKey,
  type ShotMark,
  type EditDocument,
  type EditStyle,
  type EditFormat,
  type EditOverlay,
  type EditShot,
  type MediaItem,
  type ShotAlternate,
  type ShotScene,
  type VariableValue,
} from '../types';

export const ALLOWED_FPS = [24, 25, 30, 50, 60] as const;
export const COMPOSITION_PATH = /^compositions\/[A-Za-z0-9_-]{1,64}\.html$/;
/** A composition variable that stands for one of the user's photos; compiled to its file URL. */
export const MEDIA_REF = /^media:([A-Za-z0-9_-]{1,40})$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const MIN_SECONDS = 0.1;
const SOURCE_TOLERANCE = 0.05;
const MAX_CAMERA_KEYS = 24;
const MAX_MARKS = 40;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const MAX_ALTERNATES = 3;

export interface ValidationContext {
  media: MediaItem[];
  maxSeconds: number;
  /** Example shot count, for `refShot` bounds. */
  exampleShots: number;
  /** Composition files present in the workspace. */
  files: Iterable<string>;
  /** Missing composition files are errors (finishing) rather than warnings (mid-run). */
  requireFiles: boolean;
}

export interface ValidationResult {
  document: EditDocument;
  errors: string[];
  warnings: string[];
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function documentDuration(document: Pick<EditDocument, 'shots'>): number {
  return round3(document.shots.reduce((sum, shot) => sum + shot.duration, 0));
}

/** Source seconds a shot consumes. Photos have no source time. */
export function sourceSpan(
  shot: Pick<EditShot, 'duration' | 'speed'>,
  media: MediaItem | undefined
): number {
  return media?.kind === 'photo' ? 0 : shot.duration * shot.speed;
}

export function fitsSource(media: MediaItem | undefined, sourceIn: number, span: number): boolean {
  if (!media || media.kind === 'audio') return false;
  if (media.kind === 'photo') return true;
  return sourceIn >= 0 && sourceIn + span <= media.duration + SOURCE_TOLERANCE;
}

/**
 * Validate and normalise an edit document from the agent or the timeline. Times are snapped to the
 * frame grid, defaults filled in and text labels synced to their `text` variable.
 */
export function validateDocument(input: unknown, context: ValidationContext): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const raw = isObject(input) ? input : {};
  if (!isObject(input)) errors.push('The document must be an object.');

  const format = validateFormat(raw.format, errors);
  const snap = (seconds: number) => Math.round(seconds * format.fps) / format.fps;
  const media = new Map(context.media.map((item) => [item.id, item]));
  const files = new Set(context.files);
  const ids = new Set<string>();
  const compositions: CompositionContext = {
    files,
    media,
    requireFiles: context.requireFiles,
    errors,
    warnings,
  };

  const claimId = (id: unknown, where: string): string => {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
      errors.push(`${where}: id must be 1-40 letters, digits, - or _.`);
      return String(id ?? '');
    }
    if (ids.has(id)) errors.push(`${where}: id "${id}" is used more than once.`);
    ids.add(id);
    return id;
  };

  const rawShots = Array.isArray(raw.shots) ? raw.shots : [];
  if (rawShots.length === 0) errors.push('The document needs at least one shot.');

  const shots: EditShot[] = rawShots.map((value, index) => {
    const shot = isObject(value) ? value : {};
    const where = `shots[${index}]`;
    const id = claimId(shot.id, where);
    const label = `${where} (${id})`;
    const duration = isNumber(shot.duration) ? snap(shot.duration) : 0;
    if (duration < MIN_SECONDS)
      errors.push(`${label}: duration must be at least ${MIN_SECONDS} s.`);

    let scene: ShotScene | null = null;
    let item: MediaItem | undefined;
    if (shot.scene !== undefined && shot.scene !== null) {
      if (shot.mediaId !== undefined && shot.mediaId !== null)
        errors.push(`${label}: a shot has either a mediaId or a scene, not both.`);
      scene = validateScene(shot.scene, label, compositions);
    } else {
      item = typeof shot.mediaId === 'string' ? media.get(shot.mediaId) : undefined;
      if (!item || item.kind === 'audio')
        errors.push(
          `${label}: mediaId must be one of the user's videos or photos, or use a scene.`
        );
    }

    const stillFrame = !!scene || item?.kind === 'photo';
    const speed = stillFrame ? 1 : isNumber(shot.speed) ? shot.speed : 1;
    if (speed < 0.25 || speed > 4) errors.push(`${label}: speed must be between 0.25 and 4.`);
    const sourceIn = stillFrame ? 0 : isNumber(shot.sourceIn) ? round3(shot.sourceIn) : -1;
    if (item && !stillFrame && !fitsSource(item, sourceIn, duration * speed)) {
      errors.push(
        `${label}: needs ${round3(duration * speed)} s of source from ${sourceIn} s, but ${item.name} is ${round3(item.duration)} s long.`
      );
    }

    const move = SHOT_MOVES.includes(shot.move as never) ? (shot.move as EditShot['move']) : 'none';
    if (shot.move !== undefined && move !== shot.move)
      errors.push(`${label}: move must be one of ${SHOT_MOVES.join(', ')}.`);
    let transitionIn = SHOT_TRANSITIONS.includes(shot.transitionIn as never)
      ? (shot.transitionIn as EditShot['transitionIn'])
      : 'cut';
    if (shot.transitionIn !== undefined && transitionIn !== shot.transitionIn) {
      errors.push(`${label}: transitionIn must be one of ${SHOT_TRANSITIONS.join(', ')}.`);
    }
    if (index === 0) transitionIn = 'cut';

    let refShot: number | null = null;
    if (isNumber(shot.refShot)) {
      if (
        Number.isInteger(shot.refShot) &&
        shot.refShot >= 0 &&
        shot.refShot < context.exampleShots
      )
        refShot = shot.refShot;
      else if (context.exampleShots === 0)
        errors.push(`${label}: refShot must be null; there is no example.`);
      else
        errors.push(
          `${label}: refShot must be an example shot index from 0 to ${context.exampleShots - 1}, or null.`
        );
    }

    const alternates = scene
      ? []
      : validateAlternates(shot.alternates, duration, speed, media, label, warnings);

    let framing: EditShot['framing'];
    if (shot.framing !== undefined && shot.framing !== null) {
      const value = isObject(shot.framing) ? shot.framing : {};
      if (
        scene ||
        !isNumber(value.x) ||
        !isNumber(value.y) ||
        !isNumber(value.zoom) ||
        value.x < 0 ||
        value.x > 1 ||
        value.y < 0 ||
        value.y > 1 ||
        value.zoom < 1 ||
        value.zoom > 4
      ) {
        errors.push(`${label}: framing needs x and y from 0 to 1 and zoom from 1 to 4 on footage.`);
      } else {
        framing = { x: value.x, y: value.y, zoom: value.zoom };
      }
    }

    let fit: EditShot['fit'];
    if (shot.fit !== undefined && shot.fit !== null && shot.fit !== 'cover') {
      if (!SHOT_FITS.includes(shot.fit as never) || scene) {
        errors.push(`${label}: fit must be "cover" or "contain-blur", on footage only.`);
      } else if (framing) {
        errors.push(`${label}: use either framing (crop in) or fit "contain-blur" (show the whole clip), not both.`);
      } else {
        fit = shot.fit as EditShot['fit'];
      }
    }

    let camera: EditShot['camera'];
    if (shot.camera !== undefined && shot.camera !== null) {
      const keys = Array.isArray(shot.camera) ? shot.camera : [];
      const parsed = keys.slice(0, MAX_CAMERA_KEYS).map((value) => {
        const key = isObject(value) ? value : {};
        const ok = isNumber(key.at) && isNumber(key.x) && isNumber(key.y) && isNumber(key.zoom) &&
          key.at >= 0 && key.at <= duration + 1e-6 && key.x >= 0 && key.x <= 1 && key.y >= 0 && key.y <= 1 && key.zoom >= 1 && key.zoom <= 4;
        const ease = CAMERA_EASES.includes(key.ease as never) ? (key.ease as CameraKey['ease']) : undefined;
        return ok ? { at: round3(key.at as number), x: key.x as number, y: key.y as number, zoom: key.zoom as number, ...(ease && ease !== 'smooth' && { ease }) } : null;
      });
      if (scene) errors.push(`${label}: camera moves are for footage; animate a scene inside its composition.`);
      else if (!keys.length || keys.length > MAX_CAMERA_KEYS || parsed.some((key) => !key))
        errors.push(`${label}: camera needs 1 to ${MAX_CAMERA_KEYS} keys, each with at (0 to the shot's ${duration} s), x and y from 0 to 1 and zoom from 1 to 4.`);
      else if (parsed.some((key, i) => i > 0 && key!.at <= parsed[i - 1]!.at))
        errors.push(`${label}: camera keys must be in time order with increasing at.`);
      else if (framing) errors.push(`${label}: use either framing (a still crop) or camera (an animated one), not both.`);
      else if (['push-in', 'pull-out', 'pan-left', 'pan-right'].includes(move))
        errors.push(`${label}: camera replaces move "${move}"; set move to "none" (punch and shake still work with it).`);
      else camera = parsed as CameraKey[];
    }

    let marks: EditShot['marks'];
    if (shot.marks !== undefined && shot.marks !== null) {
      const list = Array.isArray(shot.marks) ? shot.marks : [];
      if (scene) errors.push(`${label}: marks are for footage; draw on a scene inside its composition.`);
      else if (!list.length || list.length > MAX_MARKS) errors.push(`${label}: marks needs 1 to ${MAX_MARKS} marks.`);
      else {
        const valid: ShotMark[] = [];
        list.forEach((value, index) => {
          const problem = validateMark(value, duration);
          if (typeof problem === 'string') errors.push(`${label} marks[${index}]: ${problem}`);
          else valid.push(problem);
        });
        if (valid.length === list.length) marks = valid;
      }
    }

    let creatorLayout: EditShot['creatorLayout'];
    if (shot.creatorLayout != null) {
      const layout = isObject(shot.creatorLayout) ? shot.creatorLayout : {};
      const validRegion = (region: unknown) => isObject(region) &&
        ['x', 'y', 'width', 'height'].every(key => isNumber(region[key])) &&
        (region.x as number) >= 0 && (region.y as number) >= 0 &&
        (region.width as number) > 0 && (region.height as number) > 0 &&
        (region.x as number) + (region.width as number) <= 1.000001 &&
        (region.y as number) + (region.height as number) <= 1.000001;
      if (scene || format.width >= format.height || (layout.top !== undefined && !validRegion(layout.top)) || !validRegion(layout.speaker) || framing || fit || camera || marks || move !== 'none') {
        errors.push(`${label}: creatorLayout requires a measured speaker rectangle and optional top rectangle (x/y/width/height within 0–1) on vertical footage, without framing or camera moves.`);
      } else {
        creatorLayout = layout as unknown as NonNullable<EditShot['creatorLayout']>;
      }
    }

    return {
      id,
      mediaId: scene ? null : typeof shot.mediaId === 'string' ? shot.mediaId : '',
      scene,
      sourceIn: Math.max(0, sourceIn),
      duration,
      speed,
      move,
      transitionIn,
      refShot,
      description: typeof shot.description === 'string' ? shot.description.slice(0, 200) : '',
      alternates,
      ...(framing && { framing }),
      ...(fit && { fit }),
      ...(camera && { camera }),
      ...(marks && { marks }),
      ...(creatorLayout && { creatorLayout }),
    };
  });

  const total = documentDuration({ shots });
  if (total > context.maxSeconds + 0.5 / format.fps) {
    errors.push(`The video is ${total} s long; the limit is ${context.maxSeconds} s.`);
  }

  const style = validateStyle(raw.style, errors);
  const music = validateMusic(raw.music, media, total, errors, warnings);
  const clipAudio = isNumber(raw.clipAudio) ? clamp(raw.clipAudio, 0, 1) : music ? 0 : 1;
  const overlays = (Array.isArray(raw.overlays) ? raw.overlays : []).map((value, index) =>
    validateOverlay(value, index, { claimId, snap, epsilon: 0.5 / format.fps, total, compositions })
  );
  checkLaneOverlaps(overlays, format.fps, errors);

  return {
    document: {
      title:
        typeof raw.title === 'string' && raw.title.trim()
          ? raw.title.trim().slice(0, 120)
          : 'Untitled video',
      format,
      ...(style && { style }),
      music,
      clipAudio,
      shots,
      overlays,
      ...(Number.isInteger(raw.creatorSkillEditorialVersion) && (raw.creatorSkillEditorialVersion as number) > 0
        ? { creatorSkillEditorialVersion: raw.creatorSkillEditorialVersion as number } : {}),
    },
    errors,
    warnings,
  };
}

function validateFormat(value: unknown, errors: string[]): EditFormat {
  const format = isObject(value) ? value : {};
  const width = isNumber(format.width) ? Math.round(format.width) : 0;
  const height = isNumber(format.height) ? Math.round(format.height) : 0;
  const fps = isNumber(format.fps) ? Math.round(format.fps) : 0;
  const sizeOk = (size: number) => size >= 240 && size <= 3840 && size % 2 === 0;
  if (!sizeOk(width) || !sizeOk(height))
    errors.push('format.width and format.height must be even numbers from 240 to 3840.');
  if (!ALLOWED_FPS.includes(fps as never))
    errors.push(`format.fps must be one of ${ALLOWED_FPS.join(', ')}.`);
  return {
    width: sizeOk(width) ? width : 1920,
    height: sizeOk(height) ? height : 1080,
    fps: ALLOWED_FPS.includes(fps as never) ? fps : 30,
  };
}

function validateAlternates(
  value: unknown,
  duration: number,
  speed: number,
  media: Map<string, MediaItem>,
  label: string,
  warnings: string[]
): ShotAlternate[] {
  if (!Array.isArray(value)) return [];
  const alternates: ShotAlternate[] = [];
  for (const entry of value) {
    if (!isObject(entry) || typeof entry.mediaId !== 'string') continue;
    const item = media.get(entry.mediaId);
    const sourceIn =
      item?.kind === 'photo' ? 0 : isNumber(entry.sourceIn) ? round3(entry.sourceIn) : -1;
    if (!fitsSource(item, sourceIn, item?.kind === 'photo' ? 0 : duration * speed)) {
      warnings.push(`${label}: dropped an alternate that doesn't fit the shot's length.`);
      continue;
    }
    if (alternates.length < MAX_ALTERNATES) {
      alternates.push({
        mediaId: entry.mediaId,
        sourceIn,
        description: typeof entry.description === 'string' ? entry.description.slice(0, 200) : '',
      });
    }
  }
  return alternates;
}

function validateMusic(
  value: unknown,
  media: Map<string, MediaItem>,
  total: number,
  errors: string[],
  warnings: string[]
): EditDocument['music'] {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) {
    errors.push('music must be an object or null.');
    return null;
  }
  const item = typeof value.mediaId === 'string' ? media.get(value.mediaId) : undefined;
  if (!item || item.kind !== 'audio') {
    errors.push("music.mediaId must be one of the user's songs.");
    return null;
  }
  const start = isNumber(value.start) ? round3(value.start) : 0;
  if (start < 0 || start >= item.duration)
    errors.push(`music.start must be within the song (0-${round3(item.duration)} s).`);
  if (start + total > item.duration + SOURCE_TOLERANCE) {
    warnings.push(`The song ends at ${round3(item.duration - start)} s, before the video does.`);
  }
  return {
    mediaId: item.id,
    start: Math.max(0, start),
    volume: isNumber(value.volume) ? clamp(value.volume, 0, 1) : 1,
  };
}

interface CompositionContext {
  files: Set<string>;
  media: Map<string, MediaItem>;
  requireFiles: boolean;
  errors: string[];
  warnings: string[];
}

interface OverlayContext {
  claimId: (id: unknown, where: string) => string;
  snap: (seconds: number) => number;
  /** Half a frame. */
  epsilon: number;
  total: number;
  compositions: CompositionContext;
}

/** The composition file a scene or overlay places, and the variables it sets on it. */
function validatePlacement(
  composition: unknown,
  variables: unknown,
  label: string,
  context: CompositionContext
) {
  const { errors, warnings } = context;
  const path = typeof composition === 'string' ? composition : '';
  if (!COMPOSITION_PATH.test(path)) {
    errors.push(`${label}: composition must be compositions/<name>.html.`);
  } else if (!context.files.has(path)) {
    if (context.requireFiles) errors.push(`${label}: ${path} doesn't exist.`);
    else warnings.push(`${label}: ${path} hasn't been written yet.`);
  }

  const values: Record<string, VariableValue> = {};
  if (isObject(variables)) {
    for (const [key, entry] of Object.entries(variables)) {
      if (typeof entry !== 'string' && typeof entry !== 'number' && typeof entry !== 'boolean') {
        errors.push(`${label}: variable "${key}" must be a string, number or boolean.`);
        continue;
      }
      const ref = typeof entry === 'string' ? MEDIA_REF.exec(entry) : null;
      if (ref && context.media.get(ref[1])?.kind !== 'photo')
        errors.push(`${label}: variable "${key}" must name one of the user's photos (media:<id>).`);
      values[key] = entry;
    }
  }
  return { composition: path, variables: values };
}

function validateScene(value: unknown, label: string, context: CompositionContext): ShotScene {
  const scene = isObject(value) ? value : {};
  if (!isObject(value)) context.errors.push(`${label}: scene must be an object.`);
  const placement = validatePlacement(scene.composition, scene.variables, label, context);
  const text = placement.variables.text;
  if (text !== undefined && (typeof text !== 'string' || !text.trim()))
    context.errors.push(`${label}: a scene's "text" variable must be non-empty words.`);
  const sceneLabel =
    typeof scene.label === 'string' && scene.label.trim()
      ? scene.label.trim().slice(0, 120)
      : typeof text === 'string'
        ? text
        : '';
  if (!sceneLabel) context.warnings.push(`${label}: add a short scene label for the timeline.`);
  return { ...placement, label: sceneLabel };
}

function validateOverlay(value: unknown, index: number, context: OverlayContext): EditOverlay {
  const { errors, warnings } = context.compositions;
  const overlay = isObject(value) ? value : {};
  const where = `overlays[${index}]`;
  const id = context.claimId(overlay.id, where);
  const label = `${where} (${id})`;

  const lane = OVERLAY_LANES.includes(overlay.lane as never)
    ? (overlay.lane as EditOverlay['lane'])
    : 'graphics';
  if (lane !== overlay.lane) errors.push(`${label}: lane must be graphics, text, captions, or sponsor.`);

  const start = isNumber(overlay.start) ? context.snap(overlay.start) : -1;
  let duration = isNumber(overlay.duration) ? context.snap(overlay.duration) : 0;
  if (start < 0) errors.push(`${label}: start must be 0 or later.`);
  if (duration < MIN_SECONDS) errors.push(`${label}: duration must be at least ${MIN_SECONDS} s.`);
  const overrun = start + duration - context.total;
  if (overrun > context.epsilon)
    errors.push(
      `${label}: ends at ${round3(start + duration)} s, after the video ends at ${context.total} s.`
    );
  else if (overrun > 0) duration = round3(context.total - start);

  const { composition, variables } = validatePlacement(
    overlay.composition,
    overlay.variables,
    label,
    context.compositions
  );

  let overlayLabel = typeof overlay.label === 'string' ? overlay.label.trim().slice(0, 120) : '';
  if (lane === 'text') {
    if (typeof variables.text !== 'string' || !variables.text.trim())
      errors.push(`${label}: text overlays need a non-empty "text" variable.`);
    else overlayLabel = variables.text;
  }
  if (!overlayLabel) warnings.push(`${label}: add a short label for the timeline.`);

  return {
    id,
    lane,
    start: Math.max(0, start),
    duration,
    label: overlayLabel,
    composition,
    variables,
  };
}

function checkLaneOverlaps(overlays: EditOverlay[], fps: number, errors: string[]) {
  const epsilon = 0.5 / fps;
  for (const lane of OVERLAY_LANES) {
    const sorted = overlays
      .filter((overlay) => overlay.lane === lane)
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const previous = sorted[i - 1];
      if (sorted[i].start < previous.start + previous.duration - epsilon) {
        errors.push(`Overlays ${previous.id} and ${sorted[i].id} overlap on the ${lane} lane.`);
      }
    }
  }
}

const unit = (value: unknown): value is number => isNumber(value) && value >= 0 && value <= 1;

/** One annotation on footage: the normalised mark, or what's wrong with it. */
function validateMark(value: unknown, shotDuration: number): ShotMark | string {
  if (!isObject(value)) return 'must be an object.';
  const type = MARK_TYPES.includes(value.type as never) ? (value.type as ShotMark['type']) : null;
  if (!type) return `type must be one of ${MARK_TYPES.join(', ')}.`;
  if (!isNumber(value.at) || value.at < 0 || value.at >= shotDuration)
    return `at must be from 0 to under the shot's ${shotDuration} s.`;
  const at = round3(value.at);
  const duration = isNumber(value.duration) && value.duration > 0 ? round3(Math.min(value.duration, shotDuration - at)) : NaN;
  if (!(duration > 0)) return 'duration must be more than 0 s.';
  const color = typeof value.color === 'string' && HEX_COLOR.test(value.color) ? value.color : undefined;
  if (value.color !== undefined && !color) return 'color must be #rrggbb.';
  const mark: ShotMark = { type, at, duration, x: 0, y: 0, ...(color && { color }) };
  if (type === 'cursor') {
    const path = Array.isArray(value.path) ? value.path : [];
    const points = path.map((point) => (isObject(point) && isNumber(point.at) && unit(point.x) && unit(point.y) ? { at: round3(point.at), x: point.x, y: point.y } : null));
    if (points.length < 2 || points.length > 60 || points.some((point) => !point))
      return 'a cursor needs a path of 2 to 60 points, each with at (shot seconds) and x, y from 0 to 1.';
    if (points.some((point, i) => i > 0 && point!.at <= points[i - 1]!.at)) return 'cursor path points must be in time order.';
    const clicks = Array.isArray(value.clicks) ? value.clicks.filter(isNumber).map(round3) : [];
    return { ...mark, x: points[0]!.x, y: points[0]!.y, path: points as NonNullable<ShotMark['path']>, ...(clicks.length && { clicks }) };
  }
  if (!unit(value.x) || !unit(value.y)) return 'x and y must be from 0 to 1 (fractions of the clip frame).';
  mark.x = value.x;
  mark.y = value.y;
  if (type === 'highlight') {
    if (!isNumber(value.w) || !isNumber(value.h) || value.w <= 0 || value.h <= 0 || value.x + value.w > 1.001 || value.y + value.h > 1.001)
      return 'a highlight needs w and h so the box stays inside the clip (x + w and y + h up to 1).';
    return { ...mark, w: value.w, h: value.h, ...(value.dim === true && { dim: true }) };
  }
  if (type === 'callout') {
    const text = typeof value.text === 'string' ? value.text.trim() : '';
    if (!text || text.length > 60) return 'a callout needs text of 1 to 60 characters.';
    const side = ['top', 'bottom', 'left', 'right'].includes(value.side as string) ? (value.side as ShotMark['side']) : 'top';
    return { ...mark, text, side };
  }
  return mark;
}

const STYLE_COLORS = ['bg', 'surface', 'text', 'muted', 'accent', 'accent2'] as const;
const STYLE_FONTS = ['Bebas Neue', 'Montserrat', 'Roboto', 'Roboto Condensed', 'Roboto SemiCondensed'];

/** The video's shared look; unknown or bad fields are reported, missing ones fall back to the kit's defaults. */
function validateStyle(value: unknown, errors: string[]): EditStyle | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isObject(value)) {
    errors.push('style must be an object.');
    return undefined;
  }
  const style: EditStyle = {};
  if (value.palette !== undefined) {
    const palette = isObject(value.palette) ? value.palette : {};
    const kept: NonNullable<EditStyle['palette']> = {};
    for (const [name, color] of Object.entries(palette)) {
      if (!STYLE_COLORS.includes(name as never)) errors.push(`style.palette.${name}: use ${STYLE_COLORS.join(', ')}.`);
      else if (typeof color !== 'string' || !HEX_COLOR.test(color)) errors.push(`style.palette.${name} must be #rrggbb.`);
      else kept[name as (typeof STYLE_COLORS)[number]] = color;
    }
    if (Object.keys(kept).length) style.palette = kept;
  }
  for (const key of ['display', 'body'] as const) {
    if (value[key] === undefined) continue;
    if (typeof value[key] === 'string' && STYLE_FONTS.includes(value[key] as string)) style[key] = value[key] as string;
    else errors.push(`style.${key} must be one of ${STYLE_FONTS.join(', ')}.`);
  }
  if (value.radius !== undefined) {
    if (isNumber(value.radius) && value.radius >= 0 && value.radius <= 64) style.radius = Math.round(value.radius);
    else errors.push('style.radius must be 0–64 (px).');
  }
  if (value.motion !== undefined) {
    if (['snappy', 'smooth', 'bouncy'].includes(value.motion as string)) style.motion = value.motion as EditStyle['motion'];
    else errors.push('style.motion must be snappy, smooth or bouncy.');
  }
  return Object.keys(style).length ? style : undefined;
}
