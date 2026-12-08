/**
 * Runs the three manual edits through the project's real director/compiler functions, in the same
 * order and with the same arguments the inspector components pass, and writes before/after evidence.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { placeShots, compileDocument } from './ai-video/compiler/compile';
import { sceneTextFields, findSceneText } from './ai-video/director/sceneText';
import { setBlockText } from './ai-video/director/edits';
import { blockTiming, trimBlock } from './ai-video/director/timing';
import { validateDocument, documentDuration } from './ai-video/director/validate';
import type { EditDocument, ShotTransition } from './ai-video/types';
import { before, files, media } from './fixture';

const out = 'out';
mkdirSync(out, { recursive: true });
const MAX = 3600; // ResultStage: policy?.max_output_seconds ?? 3600
const log: Record<string, unknown> = {};

// Text lane ids, exactly as EditTimeline builds them.
const textFields = before.shots.flatMap((shot) => (shot.scene ? sceneTextFields(shot.id, shot.scene, files) : []));
log.textLane = textFields.map((f) => ({ id: f.id, label: f.label, value: f.value }));

// ── Edit 1: ShotInspector "Text" panel → onText → setBlockText (typed character by character).
const headline = textFields.find((f) => f.shotId === 's1' && f.key === 'headline')!;
const typed = 'Sub-10. Finally.';
let doc1: EditDocument = before;
const keystrokes: string[] = [];
for (let i = 0; i <= typed.length; i++) {
  doc1 = setBlockText(doc1, headline.id, typed.slice(0, i), files); // select-all + type replaces the value
  keystrokes.push(typed.slice(0, i));
}
log.edit1 = {
  selected: headline.id,
  inspector: 'ShotInspector copyField panel (label "' + headline.label + '")',
  timingPanel: blockTiming(before, headline.id, files),
  before: before.shots[0].scene!.variables.headline,
  after: doc1.shots[0].scene!.variables.headline,
  copyFieldAfter: findSceneText(doc1, headline.id, files),
  unchanged: JSON.stringify({ ...doc1.shots[0].scene!.variables, headline: null }) ===
    JSON.stringify({ ...before.shots[0].scene!.variables, headline: null }),
};

// ── Edit 2: BlockTimingInspector "Duration (seconds)" on shot s3 → change(event,'end') → trimBlock.
const t2 = blockTiming(doc1, 's3', files)!;
const value = 3;
const doc2 = trimBlock(doc1, 's3', 'end', value - t2.duration, media, MAX, files);
log.edit2 = {
  selected: 's3',
  timingBefore: t2,
  timingAfter: blockTiming(doc2, 's3', files),
  placedBefore: placeShots(doc1),
  placedAfter: placeShots(doc2),
  totalBefore: documentDuration(doc1),
  totalAfter: documentDuration(doc2),
  sourceInUnchanged: doc2.shots[2].sourceIn === doc1.shots[2].sourceIn,
};

// ── Edit 3: TransitionInspector select on "transition:s5" → change('dissolve').
const selected3 = 'transition:s5';
const shot = doc2.shots.find((s) => `transition:${s.id}` === selected3)!;
const change = (transitionIn: ShotTransition): EditDocument => ({
  ...doc2,
  shots: doc2.shots.map((item) => (item === shot ? { ...item, transitionIn } : item)),
});
const doc3 = change('dissolve');
log.edit3 = {
  selected: selected3,
  timingPanel: blockTiming(doc2, selected3, files), // null → no duration fields for a transition
  before: shot.transitionIn,
  after: doc3.shots[4].transitionIn,
  timelineBlock: { start: Math.max(0, placeShots(doc2)[4].start - 0.2), duration: 0.4 },
};

// ── Validation (what the agent/timeline documents are checked with).
const ctx = { media, maxSeconds: MAX, exampleShots: 0, files: Object.keys(files), requireFiles: true };
for (const [name, doc] of Object.entries({ before, doc1, doc2, doc3 })) {
  const r = validateDocument(doc, ctx);
  (log as any)[`validate_${name}`] = { ok: (r as any).ok ?? !(r as any).errors?.length, errors: (r as any).errors, warnings: (r as any).warnings };
}

// ── Compile before/after to index.html (what the preview player and export render).
const context = {
  media: {
    m1: { src: 'media/m1.mp4', kind: 'video' as const, duration: 222, hasAudio: true, width: 1920, height: 1080 },
    m2: { src: 'media/m2.mp3', kind: 'audio' as const, duration: 48, hasAudio: true },
  },
  fonts: [],
  gsapSrc: 'gsap.min.js',
};
writeFileSync(`${out}/index.before.html`, compileDocument(before, context));
writeFileSync(`${out}/index.after.html`, compileDocument(doc3, context));
writeFileSync(`${out}/document.before.json`, JSON.stringify(before, null, 2));
writeFileSync(`${out}/document.after-text.json`, JSON.stringify(doc1, null, 2));
writeFileSync(`${out}/document.after-trim.json`, JSON.stringify(doc2, null, 2));
writeFileSync(`${out}/document.after.json`, JSON.stringify(doc3, null, 2));
writeFileSync(`${out}/composition-files.json`, JSON.stringify(files, null, 2));
writeFileSync(`${out}/edit-log.json`, JSON.stringify(log, null, 2));
console.log(JSON.stringify(log, null, 1));

writeFileSync(`${out}/index.after-text.html`, compileDocument(doc1, context));
writeFileSync(`${out}/index.after-trim.html`, compileDocument(doc2, context));
