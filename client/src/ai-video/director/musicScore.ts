/**
 * The score the AI writes for original music. Validated here, synthesized by the Hyperframes
 * sidecar (lib/music.mjs). Bars are 4/4; beats are counted from 0 at the video's first frame.
 */
export const MUSIC_STYLES = ['synthwave', 'house', 'pop', 'hiphop', 'lofi', 'cinematic', 'ambient', 'rock', 'none'] as const;
/** Short sounds placed at exact times (video seconds, or a time in one shot's source clip). */
export const SOUND_EFFECTS = ['click', 'tick', 'type', 'pop', 'whoosh', 'swoosh', 'chime', 'success', 'impact', 'riser'] as const;
const MAX_EFFECTS = 300;
const MAX_TYPING = 60;
const MAX_DUCKS = 20;
export const MUSIC_ENERGIES = ['intro', 'low', 'mid', 'high', 'drop', 'break', 'outro'] as const;
export const MUSIC_HITS = ['impact', 'riser', 'whoosh', 'stop'] as const;
const CHORD = /^[A-G][#b]?(m7|maj7|m9|sus2|sus4|dim|add9|m|7|5)?$/;
const MIN_BPM = 60;
const MAX_BPM = 180;
export const MAX_MUSIC_SECONDS = 600;
const MAX_SECTIONS = 40;
const MAX_HITS = 64;

export interface MusicSection {
  bars: number;
  energy: (typeof MUSIC_ENERGIES)[number];
  chords: string[];
}

/** Either `time` in the video, or `shot` plus `sourceTime` (seconds in that shot's clip). */
export interface ScoreEffect {
  sound: (typeof SOUND_EFFECTS)[number];
  gain?: number;
  time?: number;
  shot?: string;
  sourceTime?: number;
}

/** A typing span: video `start`/`end`, or `shot` plus `sourceStart`/`sourceEnd`. */
export interface ScoreTyping {
  start?: number;
  end?: number;
  shot?: string;
  sourceStart?: number;
  sourceEnd?: number;
}

export interface MusicScore {
  bpm: number;
  key: string;
  /** `none`: no music, only sound effects (for a video that uses the user's own song). */
  style: (typeof MUSIC_STYLES)[number];
  sections: MusicSection[];
  hits: Array<{ beat: number; sound: (typeof MUSIC_HITS)[number] }>;
  ending: 'ring' | 'stop';
  /** Length of an effects-only track (style `none`). */
  seconds?: number;
  /** Style `none` only: the user's song to lay the effects (and ducking) over, from `start` s. */
  bed?: { mediaId: string; start: number; path?: string };
  effects?: ScoreEffect[];
  typing?: ScoreTyping[];
  /** Pull the music down under a moment (amount 0–0.9). */
  duck?: Array<{ start: number; end: number; amount: number }>;
  /** Add a click for every detected click and key ticks for every typing span in screen-recording shots. */
  screenSounds?: boolean;
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

export function validateScore(input: unknown): { score: MusicScore | null; errors: string[] } {
  const errors: string[] = [];
  const raw = isObject(input) ? input : {};
  if (!isObject(input)) return { score: null, errors: ['The score must be an object.'] };

  const style = MUSIC_STYLES.includes(raw.style as never) ? (raw.style as MusicScore['style']) : null;
  if (!style) errors.push(`style must be one of ${MUSIC_STYLES.join(', ')}.`);
  const effectsOnly = style === 'none';
  const bpm = typeof raw.bpm === 'number' && Number.isFinite(raw.bpm) ? Math.round(raw.bpm * 100) / 100 : effectsOnly ? 120 : NaN;
  if (!(bpm >= MIN_BPM && bpm <= MAX_BPM)) errors.push(`bpm must be a number from ${MIN_BPM} to ${MAX_BPM}.`);
  const key = typeof raw.key === 'string' ? raw.key.slice(0, 20) : '';
  const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

  const rawSections = effectsOnly ? [] : Array.isArray(raw.sections) ? raw.sections.slice(0, MAX_SECTIONS + 1) : [];
  if (!effectsOnly && (!rawSections.length || rawSections.length > MAX_SECTIONS))
    errors.push(`sections must be a list of 1 to ${MAX_SECTIONS} sections.`);
  const sections: MusicSection[] = rawSections.map((value, index) => {
    const section = isObject(value) ? value : {};
    const where = `sections[${index}]`;
    const bars = typeof section.bars === 'number' && Number.isInteger(section.bars) ? section.bars : 0;
    if (bars < 1 || bars > 64) errors.push(`${where}: bars must be a whole number from 1 to 64.`);
    const energy = MUSIC_ENERGIES.includes(section.energy as never) ? (section.energy as MusicSection['energy']) : null;
    if (!energy) errors.push(`${where}: energy must be one of ${MUSIC_ENERGIES.join(', ')}.`);
    const chords = Array.isArray(section.chords) ? section.chords.map(String).slice(0, 16) : [];
    if (!chords.length) errors.push(`${where}: give at least one chord (one per bar, repeating).`);
    const bad = chords.filter((chord) => !CHORD.test(chord.trim()));
    if (bad.length) errors.push(`${where}: unknown chord ${bad.join(', ')}. Use names like Am, F, C#m7, Bbmaj7, Dsus4, G5.`);
    return { bars, energy: energy ?? 'mid', chords: chords.map((chord) => chord.trim()) };
  });
  const seconds = effectsOnly ? (isNum(raw.seconds) ? Math.round(raw.seconds * 1000) / 1000 : NaN) : undefined;
  if (effectsOnly && !(seconds! >= 1 && seconds! <= MAX_MUSIC_SECONDS))
    errors.push(`An effects-only track (style "none") needs seconds from 1 to ${MAX_MUSIC_SECONDS}: the video's length.`);
  const timing = effectsOnly ? seconds ?? 0 : bpm > 0 ? scoreSeconds({ bpm, sections }) : 0;
  if (timing > MAX_MUSIC_SECONDS) errors.push(`The music is ${Math.round(timing)} s long; the limit is ${MAX_MUSIC_SECONDS} s.`);
  const totalBeats = sections.reduce((sum, section) => sum + section.bars, 0) * 4;

  const rawHits = Array.isArray(raw.hits) ? raw.hits : [];
  if (rawHits.length > MAX_HITS) errors.push(`At most ${MAX_HITS} hits.`);
  const hits = effectsOnly ? [] : rawHits.slice(0, MAX_HITS).flatMap((value, index) => {
    const hit = isObject(value) ? value : {};
    const beat = typeof hit.beat === 'number' && Number.isFinite(hit.beat) ? Math.round(hit.beat * 4) / 4 : NaN;
    const sound = MUSIC_HITS.includes(hit.sound as never) ? (hit.sound as MusicScore['hits'][number]['sound']) : null;
    if (!(beat >= 0 && beat <= totalBeats) || !sound) {
      errors.push(`hits[${index}]: needs a beat from 0 to ${totalBeats} and a sound (${MUSIC_HITS.join(', ')}).`);
      return [];
    }
    return [{ beat, sound }];
  });

  const rawEffects = Array.isArray(raw.effects) ? raw.effects : [];
  if (rawEffects.length > MAX_EFFECTS) errors.push(`At most ${MAX_EFFECTS} effects.`);
  const effects = rawEffects.slice(0, MAX_EFFECTS).flatMap((value, index): ScoreEffect[] => {
    const effect = isObject(value) ? value : {};
    const sound = SOUND_EFFECTS.includes(effect.sound as never) ? (effect.sound as ScoreEffect['sound']) : null;
    const byTime = isNum(effect.time) && effect.time >= 0;
    const byShot = typeof effect.shot === 'string' && isNum(effect.sourceTime) && effect.sourceTime >= 0;
    if (!sound || byTime === byShot) {
      errors.push(`effects[${index}]: needs a sound (${SOUND_EFFECTS.join(', ')}) and either time, or shot plus sourceTime.`);
      return [];
    }
    const gain = isNum(effect.gain) ? Math.min(2, Math.max(0, effect.gain)) : undefined;
    return [{ sound, ...(gain !== undefined && { gain }), ...(byTime ? { time: effect.time as number } : { shot: effect.shot as string, sourceTime: effect.sourceTime as number }) }];
  });

  const rawTyping = Array.isArray(raw.typing) ? raw.typing : [];
  if (rawTyping.length > MAX_TYPING) errors.push(`At most ${MAX_TYPING} typing spans.`);
  const typing = rawTyping.slice(0, MAX_TYPING).flatMap((value, index): ScoreTyping[] => {
    const span = isObject(value) ? value : {};
    if (isNum(span.start) && isNum(span.end) && span.end > span.start && span.start >= 0) return [{ start: span.start, end: span.end }];
    if (typeof span.shot === 'string' && isNum(span.sourceStart) && isNum(span.sourceEnd) && span.sourceEnd > span.sourceStart)
      return [{ shot: span.shot, sourceStart: span.sourceStart, sourceEnd: span.sourceEnd }];
    errors.push(`typing[${index}]: give start and end, or shot plus sourceStart and sourceEnd.`);
    return [];
  });

  const rawDuck = Array.isArray(raw.duck) ? raw.duck : [];
  if (rawDuck.length > MAX_DUCKS) errors.push(`At most ${MAX_DUCKS} duck spans.`);
  const duck = rawDuck.slice(0, MAX_DUCKS).flatMap((value, index) => {
    const span = isObject(value) ? value : {};
    if (!(isNum(span.start) && isNum(span.end) && span.end > span.start && span.start >= 0)) {
      errors.push(`duck[${index}]: give start and end in video seconds.`);
      return [];
    }
    return [{ start: span.start, end: span.end, amount: isNum(span.amount) ? Math.min(0.9, Math.max(0, span.amount)) : 0.5 }];
  });
  const screenSounds = raw.screenSounds === true;
  let bed: MusicScore['bed'];
  if (raw.bed !== undefined) {
    const value = isObject(raw.bed) ? raw.bed : {};
    if (!effectsOnly) errors.push('bed is only for style "none" (effects over the user\'s song).');
    else if (typeof value.mediaId !== 'string') errors.push('bed needs the mediaId of the user\'s song.');
    else bed = { mediaId: value.mediaId, start: isNum(value.start) && value.start >= 0 ? value.start : 0 };
  }
  const ending = raw.ending === 'stop' ? 'stop' : 'ring';

  if (errors.length || !style) return { score: null, errors };
  return {
    score: {
      bpm, key, style, sections, hits, ending,
      ...(effectsOnly && { seconds }),
      ...(effects.length && { effects }),
      ...(typing.length && { typing }),
      ...(duck.length && { duck }),
      ...(screenSounds && { screenSounds }),
      ...(bed && { bed }),
    },
    errors,
  };
}

export function scoreSeconds(score: Pick<MusicScore, 'bpm' | 'sections'>): number {
  const bars = score.sections.reduce((sum, section) => sum + section.bars, 0);
  return Math.round(((bars * 4 * 60) / score.bpm) * 1000) / 1000;
}

/** Where the music's beats, bars and sections fall, for the AI to cut on. */
export function scoreSummary(score: MusicScore, mediaId: string): string {
  const r = (t: number) => Math.round(t * 1000) / 1000;
  const effects = score.effects?.length ?? 0;
  const typing = score.typing?.length ?? 0;
  const sounds = effects || typing
    ? `Sound effects: ${effects} placed${typing ? `, plus key ticks over ${typing} typing span${typing > 1 ? 's' : ''}` : ''}${score.duck?.length ? `; music ducked ${score.duck.length}×` : ''}.`
    : 'No sound effects.';
  if (score.style === 'none')
    return [
      score.bed
        ? `Laid sound effects over the song "${score.bed.mediaId}" from ${r(score.bed.start)} s, ${score.seconds} s long, as media "${mediaId}".`
        : `Composed a ${score.seconds} s sound-effects track (no music) as media "${mediaId}".`,
      `Use it as the music: "music": {"mediaId": "${mediaId}", "start": 0, "volume": ${score.bed ? 0.9 : 1}}${score.bed ? ' (the song start is already applied)' : ''}.`,
      sounds,
    ].join('\n');
  const beat = 60 / score.bpm;
  let bar = 0;
  const sections = score.sections.map((section) => {
    const start = bar * 4 * beat;
    bar += section.bars;
    return `${section.energy} ${r(start)}–${r(bar * 4 * beat)} s`;
  });
  return [
    `Composed ${scoreSeconds(score)} s of ${score.style} at ${score.bpm} BPM as media "${mediaId}".`,
    `Use it with "music": {"mediaId": "${mediaId}", "start": 0, "volume": 0.9} and set clipAudio to 0, or 0.2–0.4 to keep some natural sound.`,
    `Beat grid from 0 s: a beat every ${r(beat)} s, a bar every ${r(beat * 4)} s. Sections: ${sections.join(', ')}.`,
    score.hits.length ? `Hits: ${score.hits.map((hit) => `${hit.sound} at ${r(hit.beat * beat)} s`).join(', ')}.` : 'No hits.',
    sounds,
    score.ending === 'ring' ? 'The last chord rings for about 2 s after the grid ends.' : 'The music stops at the end of the grid.',
  ].join('\n');
}
