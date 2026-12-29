// ../../client/src/ai-video/director/musicScore.ts
var MUSIC_STYLES = ["synthwave", "house", "pop", "hiphop", "lofi", "cinematic", "ambient", "rock", "none"];
var SOUND_EFFECTS = ["click", "tick", "type", "pop", "whoosh", "swoosh", "chime", "success", "impact", "riser"];
var MAX_EFFECTS = 300;
var MAX_TYPING = 60;
var MAX_DUCKS = 20;
var MUSIC_ENERGIES = ["intro", "low", "mid", "high", "drop", "break", "outro"];
var MUSIC_HITS = ["impact", "riser", "whoosh", "stop"];
var CHORD = /^[A-G][#b]?(m7|maj7|m9|sus2|sus4|dim|add9|m|7|5)?$/;
var MIN_BPM = 60;
var MAX_BPM = 180;
var MAX_MUSIC_SECONDS = 600;
var MAX_SECTIONS = 40;
var MAX_HITS = 64;
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function validateScore(input) {
  const errors = [];
  const raw = isObject(input) ? input : {};
  if (!isObject(input)) return { score: null, errors: ["The score must be an object."] };
  const style = MUSIC_STYLES.includes(raw.style) ? raw.style : null;
  if (!style) errors.push(`style must be one of ${MUSIC_STYLES.join(", ")}.`);
  const effectsOnly = style === "none";
  const bpm = typeof raw.bpm === "number" && Number.isFinite(raw.bpm) ? Math.round(raw.bpm * 100) / 100 : effectsOnly ? 120 : NaN;
  if (!(bpm >= MIN_BPM && bpm <= MAX_BPM)) errors.push(`bpm must be a number from ${MIN_BPM} to ${MAX_BPM}.`);
  const key = typeof raw.key === "string" ? raw.key.slice(0, 20) : "";
  const isNum = (value) => typeof value === "number" && Number.isFinite(value);
  const rawSections = effectsOnly ? [] : Array.isArray(raw.sections) ? raw.sections.slice(0, MAX_SECTIONS + 1) : [];
  if (!effectsOnly && (!rawSections.length || rawSections.length > MAX_SECTIONS))
    errors.push(`sections must be a list of 1 to ${MAX_SECTIONS} sections.`);
  const sections = rawSections.map((value, index) => {
    const section = isObject(value) ? value : {};
    const where = `sections[${index}]`;
    const bars = typeof section.bars === "number" && Number.isInteger(section.bars) ? section.bars : 0;
    if (bars < 1 || bars > 64) errors.push(`${where}: bars must be a whole number from 1 to 64.`);
    const energy = MUSIC_ENERGIES.includes(section.energy) ? section.energy : null;
    if (!energy) errors.push(`${where}: energy must be one of ${MUSIC_ENERGIES.join(", ")}.`);
    const chords = Array.isArray(section.chords) ? section.chords.map(String).slice(0, 16) : [];
    if (!chords.length) errors.push(`${where}: give at least one chord (one per bar, repeating).`);
    const bad = chords.filter((chord) => !CHORD.test(chord.trim()));
    if (bad.length) errors.push(`${where}: unknown chord ${bad.join(", ")}. Use names like Am, F, C#m7, Bbmaj7, Dsus4, G5.`);
    return { bars, energy: energy ?? "mid", chords: chords.map((chord) => chord.trim()) };
  });
  const seconds = effectsOnly ? isNum(raw.seconds) ? Math.round(raw.seconds * 1e3) / 1e3 : NaN : void 0;
  if (effectsOnly && !(seconds >= 1 && seconds <= MAX_MUSIC_SECONDS))
    errors.push(`An effects-only track (style "none") needs seconds from 1 to ${MAX_MUSIC_SECONDS}: the video's length.`);
  const timing = effectsOnly ? seconds ?? 0 : bpm > 0 ? scoreSeconds({ bpm, sections }) : 0;
  if (timing > MAX_MUSIC_SECONDS) errors.push(`The music is ${Math.round(timing)} s long; the limit is ${MAX_MUSIC_SECONDS} s.`);
  const totalBeats = sections.reduce((sum, section) => sum + section.bars, 0) * 4;
  const rawHits = Array.isArray(raw.hits) ? raw.hits : [];
  if (rawHits.length > MAX_HITS) errors.push(`At most ${MAX_HITS} hits.`);
  const hits = effectsOnly ? [] : rawHits.slice(0, MAX_HITS).flatMap((value, index) => {
    const hit = isObject(value) ? value : {};
    const beat = typeof hit.beat === "number" && Number.isFinite(hit.beat) ? Math.round(hit.beat * 4) / 4 : NaN;
    const sound = MUSIC_HITS.includes(hit.sound) ? hit.sound : null;
    if (!(beat >= 0 && beat <= totalBeats) || !sound) {
      errors.push(`hits[${index}]: needs a beat from 0 to ${totalBeats} and a sound (${MUSIC_HITS.join(", ")}).`);
      return [];
    }
    return [{ beat, sound }];
  });
  const rawEffects = Array.isArray(raw.effects) ? raw.effects : [];
  if (rawEffects.length > MAX_EFFECTS) errors.push(`At most ${MAX_EFFECTS} effects.`);
  const effects = rawEffects.slice(0, MAX_EFFECTS).flatMap((value, index) => {
    const effect = isObject(value) ? value : {};
    const sound = SOUND_EFFECTS.includes(effect.sound) ? effect.sound : null;
    const byTime = isNum(effect.time) && effect.time >= 0;
    const byShot = typeof effect.shot === "string" && isNum(effect.sourceTime) && effect.sourceTime >= 0;
    if (!sound || byTime === byShot) {
      errors.push(`effects[${index}]: needs a sound (${SOUND_EFFECTS.join(", ")}) and either time, or shot plus sourceTime.`);
      return [];
    }
    const gain = isNum(effect.gain) ? Math.min(2, Math.max(0, effect.gain)) : void 0;
    return [{ sound, ...gain !== void 0 && { gain }, ...byTime ? { time: effect.time } : { shot: effect.shot, sourceTime: effect.sourceTime } }];
  });
  const rawTyping = Array.isArray(raw.typing) ? raw.typing : [];
  if (rawTyping.length > MAX_TYPING) errors.push(`At most ${MAX_TYPING} typing spans.`);
  const typing = rawTyping.slice(0, MAX_TYPING).flatMap((value, index) => {
    const span = isObject(value) ? value : {};
    if (isNum(span.start) && isNum(span.end) && span.end > span.start && span.start >= 0) return [{ start: span.start, end: span.end }];
    if (typeof span.shot === "string" && isNum(span.sourceStart) && isNum(span.sourceEnd) && span.sourceEnd > span.sourceStart)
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
  let bed;
  if (raw.bed !== void 0) {
    const value = isObject(raw.bed) ? raw.bed : {};
    if (!effectsOnly) errors.push(`bed is only for style "none" (effects over the user's song).`);
    else if (typeof value.mediaId !== "string") errors.push("bed needs the mediaId of the user's song.");
    else bed = { mediaId: value.mediaId, start: isNum(value.start) && value.start >= 0 ? value.start : 0 };
  }
  const ending = raw.ending === "stop" ? "stop" : "ring";
  if (errors.length || !style) return { score: null, errors };
  return {
    score: {
      bpm,
      key,
      style,
      sections,
      hits,
      ending,
      ...effectsOnly && { seconds },
      ...effects.length && { effects },
      ...typing.length && { typing },
      ...duck.length && { duck },
      ...screenSounds && { screenSounds },
      ...bed && { bed }
    },
    errors
  };
}
function scoreSeconds(score) {
  const bars = score.sections.reduce((sum, section) => sum + section.bars, 0);
  return Math.round(bars * 4 * 60 / score.bpm * 1e3) / 1e3;
}
function scoreSummary(score, mediaId) {
  const r = (t) => Math.round(t * 1e3) / 1e3;
  const effects = score.effects?.length ?? 0;
  const typing = score.typing?.length ?? 0;
  const sounds = effects || typing ? `Sound effects: ${effects} placed${typing ? `, plus key ticks over ${typing} typing span${typing > 1 ? "s" : ""}` : ""}${score.duck?.length ? `; music ducked ${score.duck.length}\xD7` : ""}.` : "No sound effects.";
  if (score.style === "none")
    return [
      score.bed ? `Laid sound effects over the song "${score.bed.mediaId}" from ${r(score.bed.start)} s, ${score.seconds} s long, as media "${mediaId}".` : `Composed a ${score.seconds} s sound-effects track (no music) as media "${mediaId}".`,
      `Use it as the music: "music": {"mediaId": "${mediaId}", "start": 0, "volume": ${score.bed ? 0.9 : 1}}${score.bed ? " (the song start is already applied)" : ""}.`,
      sounds
    ].join("\n");
  const beat = 60 / score.bpm;
  let bar = 0;
  const sections = score.sections.map((section) => {
    const start = bar * 4 * beat;
    bar += section.bars;
    return `${section.energy} ${r(start)}\u2013${r(bar * 4 * beat)} s`;
  });
  return [
    `Composed ${scoreSeconds(score)} s of ${score.style} at ${score.bpm} BPM as media "${mediaId}".`,
    `Use it with "music": {"mediaId": "${mediaId}", "start": 0, "volume": 0.9} and set clipAudio to 0, or 0.2\u20130.4 to keep some natural sound.`,
    `Beat grid from 0 s: a beat every ${r(beat)} s, a bar every ${r(beat * 4)} s. Sections: ${sections.join(", ")}.`,
    score.hits.length ? `Hits: ${score.hits.map((hit) => `${hit.sound} at ${r(hit.beat * beat)} s`).join(", ")}.` : "No hits.",
    sounds,
    score.ending === "ring" ? "The last chord rings for about 2 s after the grid ends." : "The music stops at the end of the grid."
  ].join("\n");
}
export {
  MAX_MUSIC_SECONDS,
  MUSIC_ENERGIES,
  MUSIC_HITS,
  MUSIC_STYLES,
  SOUND_EFFECTS,
  scoreSeconds,
  scoreSummary,
  validateScore
};
