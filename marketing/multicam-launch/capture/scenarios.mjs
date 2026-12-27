/* The three takes used in the film. Each take drives the real editor and writes one frame per 1/60 s,
   plus events.json: element positions and click times that the motion-graphics layer follows. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, MEDIA } from './editor-driver.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.OUT || path.resolve(here, '../assets/ui'), FPS = 60, draft = process.env.DRAFT;
const VW = 1536, VH = 864, DSF = draft ? 1 : 2.5;
export const CAMS = [['host', 'Host'], ['guest', 'Guest'], ['duo', 'Studio Wide'], ['reaction', 'Reaction'], ['gameplay', 'Gameplay'], ['facecam', 'Facecam'], ['facecam2', 'Facecam 2'], ['wide', 'Stage Wide'], ['left', 'Stage Left'], ['right', 'Stage Right'], ['overhead', 'Overhead'], ['jib', 'Jib'], ['profile', 'Host Profile'], ['desk', 'Player Desk'], ['backstage', 'Backstage'], ['detail', 'Table Detail']];
const STARTS = JSON.parse(fs.readFileSync(path.join(MEDIA, 'starts.json')));
const media = (n) => [...CAMS.slice(0, n).map(([f, name]) => ({ id: f, name, type: 'video', file: f + '.mp4', thumb: f + '.thumb.jpg', duration: (630 - STARTS[f]) / 30, width: ['facecam2', 'wide', 'left', 'right', 'overhead', 'jib', 'profile', 'desk', 'backstage', 'detail'].includes(f) ? 960 : 1920, height: 1080 })), { id: 'mix', name: 'Studio Mix.wav', type: 'audio', file: 'mix.wav', duration: 21 }, ...(n === 6 ? [['mic_host', 'Host Mic.wav'], ['mic_guest', 'Guest Mic.wav'], ['mic_player', 'Player Mic.wav']].map(([f, name]) => ({ id: f, name, type: 'audio', file: f + '.wav', duration: 21 - 28 / 30 })) : [])];

class Take {
  constructor(d, name) { this.d = d; this.p = d.page; this.name = name; this.n = 0; this.ev = []; this.dir = path.join(OUT, name); fs.mkdirSync(this.dir, { recursive: true }); }
  get t() { return this.n / FPS; }
  mark(kind, data = {}) { this.ev.push({ t: +this.t.toFixed(4), kind, ...data }); }
  async box(loc) { const b = await loc.boundingBox(); return { x: b.x / VW, y: b.y / VH, w: b.width / VW, h: b.height / VH }; }
  async frame() { const f = path.join(this.dir, String(this.n).padStart(5, '0') + '.jpg'); if (!draft || this.n % 15 === 0) await this.d.shot(f); this.n++; }
  async run(sec, step = true) { const end = this.n + Math.round(sec * FPS); while (this.n < end) { if (step) await this.d.step(1000 / FPS); await this.frame(); } }
  async until(t) { await this.run(t - this.t); }
  /** Let genuine asynchronous work finish while recording the interface at a known acceleration. */
  async live(sec, speed, done) { const end = this.n + Math.round(sec * FPS); const { p } = this; await p.evaluate(() => __clock.release()); const t0 = Date.now(); let last = -1, ok = false; const from = this.n; this.mark('live-start', { speed });
    while (this.n < end && !ok) { await this.frame(); ok = await done(); } const real = (Date.now() - t0) / 1000; this.mark('live-end', { realSeconds: real }); await p.evaluate(() => __clock.hold()); await this.until(end / FPS); }
  async hover(loc) { const b = await loc.boundingBox(); await this.p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); }
  async click(loc, label) { await this.hover(loc); this.mark('click', { label, box: await this.box(loc) }); await loc.click(); await this.d.settle(); }
  async key(k, label) { this.mark('key', { key: k, label }); await this.p.keyboard.press(k); await this.d.settle(); }
  async regions() { const g = async (n, s) => { const l = this.p.locator(s).first(); if (await l.count()) this.mark('region', { name: n, box: await this.box(l) }); }; await g('timeline', '[data-tour-id=tour-editor-timeline]'); await g('program', '.preview-canvas-wrapper'); await g('grid', '.grid.absolute'); await g('left', 'aside >> nth=0'); await g('right', 'aside >> nth=1'); await g('export', '[data-tour-id=tour-editor-export] button'); await g('multicamTab', 'nav[aria-label="Editor panels"] button >> nth=1'); }
  async cuts() { return this.p.evaluate(() => { const t = editor.timeline.getTracks().find((x) => x.multicam); return t.elements.map((e) => ({ id: e.mediaId, start: e.startTime, dur: e.duration, trim: e.trimStart })); }); }
  async save(extra = {}) { fs.writeFileSync(path.join(this.dir, 'events.json'), JSON.stringify({ fps: FPS, frames: this.n, viewport: [VW, VH], events: this.ev, ...extra }, null, 1)); console.log(this.name, this.n, 'frames'); }
}
const start = async (name, n) => { const d = await launch({ dsf: DSF, width: VW, height: VH }); await d.importMedia(media(n)); await d.page.waitForTimeout(600); return new Take(d, name); };
const row = (p, name) => p.locator('aside').first().locator('label').filter({ has: p.locator(`span[title="${name}"]`) });
const pickAll = async (tk, n) => { for (const [, name] of CAMS.slice(0, n)) await row(tk.p, name).locator('input').click(); };
const master = (tk, id = 'mix') => tk.p.locator('aside select').filter({ has: tk.p.locator('option[value="mix"]') }).first().selectOption(id);
/** Bring a project to the point where all angles are matched and the sequence exists, off camera. */
async function prepared(tk, n) {
  await tk.d.tab('Multicam'); await pickAll(tk, n); await master(tk); await tk.d.text('Match audio waveforms').click();
  await tk.p.waitForFunction(() => /Waveforms matched|Check manually/.test(document.body.innerText), null, { timeout: 120000 }); console.log(await tk.p.locator('aside [role=status]').allInnerTexts());
  // offsets of feeds that share no usable room sound are typed in by hand, as an editor would
  const off = Object.fromEntries(CAMS.slice(0, n).map(([f]) => [f, STARTS.host - STARTS[f]])); let i = 0;
  for (const [f, name] of CAMS.slice(0, n)) { const inp = tk.p.locator(`input[aria-label="${name} offset in frames"]`), v = +(await inp.inputValue()); if (v !== off[f]) { console.log('manual offset', name, v, '->', off[f]); await inp.fill(String(off[f])); await inp.press('Tab'); } i++; }
  await tk.d.text('Create sequence').click(); await tk.p.waitForFunction(() => editor.timeline.getTracks().some((t) => t.multicam), null, { timeout: 60000 });
  await tk.p.waitForTimeout(1500);
}
const wait = (tk, ms) => tk.p.waitForTimeout(ms);
const timelineFit = async (tk) => { const b = tk.p.locator('button[aria-label*="fit" i]'); if (await b.count()) await b.first().click().catch(() => 0); };

const takes = {
  /* film 6.0–20.0: open Multicam, choose sources, match waveforms, create the sequence, cut live with the keyboard */
  async podcast() {
    const tk = await start('podcast', 4), { d, p } = tk; await wait(tk, 1500); await d.hold(); await d.settle(); await tk.regions();
    await tk.until(.5); await tk.click(p.locator('nav[aria-label="Editor panels"] button').nth(1), 'multicam'); await tk.run(.2);
    for (const [i, [, name]] of CAMS.slice(0, 4).entries()) { await tk.until(1 + i * .25); await tk.click(row(p, name).locator('input'), 'pick' + i); }
    await tk.until(2.05); await tk.regions(); await master(tk); tk.mark('master'); await tk.until(2.9);
    const b = d.text('Match audio waveforms'); await tk.click(b, 'sync'); // film 9.0
    await tk.live(1.6, 'live', () => p.evaluate(() => /Waveforms matched|Check manually/.test(document.body.innerText)));
    tk.mark('synced', { status: await p.locator('aside [role=status]').allInnerTexts(), offsets: await p.locator('input[aria-label$="offset in frames"]').evaluateAll((x) => x.map((i) => +i.value)) }); await tk.regions();
    await tk.until(5.5); await tk.click(d.text('Create sequence'), 'create'); await p.evaluate(() => __clock.release()); await p.waitForFunction(() => editor.timeline.getTracks().some((t) => t.multicam)); await wait(tk, 1500); await p.evaluate(() => editor.playback.seek({ time: 3.6 })); await wait(tk, 1500); await d.hold(); await d.settle();
    await tk.until(6); await tk.regions(); await p.keyboard.press('Space'); await wait(tk, 400); await p.evaluate(() => { if (!editor.playback.getIsPlaying()) editor.playback.play(); }); await wait(tk, 200); tk.mark('play'); // film 12.0
    for (const [t, k, l] of [[8, '2', 'Guest'], [9, '4', 'Reaction'], [10, '3', 'Studio Wide'], [11, '1', 'Host'], [11.5, '2', 'Guest'], [12, '4', 'Reaction'], [12.5, '3', 'Studio Wide'], [13, '1', 'Host'], [13.5, '2', 'Guest']]) { await tk.until(t); await tk.key(k, l); }
    await tk.until(14.5); await tk.regions(); await tk.save({ cuts: await tk.cuts() }); await d.close();
  },
  /* film 20.0–27.0: AI Director on six feeds; analysis is the real local pass, recorded live */
  async director() {
    const tk = await start('director', 6), { d, p } = tk; await prepared(tk, 6);
    const set = async (name, role, pr) => { await p.locator(`select[aria-label="${name} role"]`).selectOption(role); if (pr !== undefined) await p.locator(`input[aria-label="${name} priority"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, pr); };
    await d.text('AI Director').click(); await p.locator('aside').nth(1).locator('select').first().selectOption('Multi-stream');
    for (const [cam, mic] of [['Host', 'mic_host'], ['Guest', 'mic_guest'], ['Reaction', 'mic_guest'], ['Facecam', 'mic_player']]) await p.locator(`select[aria-label="${cam} speaker microphone"]`).selectOption(mic);
    await p.locator('aside').nth(1).locator('input[type=range][min="1"]').evaluate((e) => { e.value = 2; e.dispatchEvent(new Event('input', { bubbles: true })); });
await p.locator('label', { hasText: 'Reaction sensitivity' }).locator('input').evaluate((e) => { e.value = 20; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await set('Host', 'Speaker', 2); await set('Guest', 'Speaker', 2); await set('Studio Wide', 'Wide', 4); await set('Reaction', 'Reaction', 3); await set('Gameplay', 'Gameplay', 3); await set('Facecam', 'Facecam', 2);
    if (await d.text('Update sequence').count()) { await d.text('Update sequence').click(); await wait(tk, 1500); }
    if (await d.text('Rebuild sequence').count()) { await d.text('Rebuild sequence').click(); await wait(tk, 1500); }
    await p.evaluate(() => editor.playback.seek({ time: 2.4 })); await d.text('Sync').click(); await wait(tk, 1500); await d.hold(); await d.settle(); await tk.regions();
    await tk.until(.25); await tk.click(d.text('AI Director'), 'director'); await tk.regions(); tk.mark('region', { name: 'analyze', box: await tk.box(d.text('Analyze cameras')) });
    await tk.until(1.5); await tk.click(d.text('Analyze cameras'), 'analyze');
    // the pass runs in real time; frames are sampled across it and played back faster
    await p.evaluate(() => __clock.release()); const raw = []; const t0 = Date.now(), tmp = path.join(tk.dir, 'raw'); fs.mkdirSync(tmp, { recursive: true });
    while (!(await p.locator('button', { hasText: /^\s*Apply \d+ shots?/ }).count())) { const f = path.join(tmp, raw.length + '.jpg'); await d.shot(f); raw.push(f); if (Date.now() - t0 > 400000) throw Error('analysis did not finish: ' + (await p.locator('aside [role=status]').allInnerTexts())); await wait(tk, draft ? 900 : 100); }
    const real = (Date.now() - t0) / 1000, N = Math.round(1.5 * FPS); tk.mark('live-start', { realSeconds: real }); for (let i = 0; i < N; i++) { fs.copyFileSync(raw[Math.floor(i / N * raw.length)], path.join(tk.dir, String(tk.n).padStart(5, '0') + '.jpg')); tk.n++; } tk.mark('live-end');
    await d.hold(); await p.locator('button', { hasText: /^\s*Apply/ }).scrollIntoViewIfNeeded(); await d.settle(); const apply = p.locator('button', { hasText: /^\s*Apply/ }); tk.mark('region', { name: 'apply', box: await tk.box(apply), text: (await apply.innerText()).trim() });
    await tk.until(4.5); await tk.click(apply, 'apply'); await p.evaluate(() => __clock.release()); await p.waitForFunction(() => editor.timeline.getTracks().find((t) => t.multicam).elements.length > 1); await wait(tk, 2500); await p.evaluate(() => editor.playback.seek({ time: 12.0 })); await wait(tk, 1500); await d.hold(); await d.settle(); await tk.regions();
    await tk.until(5); await p.evaluate(() => editor.playback.play()); await wait(tk, 300); tk.mark('play'); await tk.until(7.75); await tk.save({ cuts: await tk.cuts(), analysisSeconds: real }); await d.close();
  },
  /* film 4.0–6.0 and 27.0–32.5: sixteen feeds, optimized preview, angle changes, a scrub */
  async sixteen() {
    const tk = await start('sixteen', 16), { d, p } = tk; await prepared(tk, 16);
    await p.waitForFunction(() => document.body.innerText.includes('Optimized preview active'), null, { timeout: 240000 });
    await p.evaluate(() => editor.playback.seek({ time: 11.4 })); await wait(tk, 2500); await d.hold(); await d.settle(); await tk.regions(); await p.evaluate(() => editor.playback.play()); await wait(tk, 300);
    tk.mark('A'); await tk.until(2.6); tk.mark('A-end'); await p.evaluate(() => __clock.release()); await p.evaluate(() => { editor.playback.pause(); editor.playback.seek({ time: 6.4 }); }); await p.waitForFunction(() => document.body.innerText.includes('Optimized preview active'), null, { timeout: 240000 }); await wait(tk, 2500); await d.hold(); await d.settle(); await p.evaluate(() => editor.playback.play()); await wait(tk, 300);
    await p.locator('aside').first().evaluate((e) => { e.scrollTop = e.scrollHeight; }); await d.settle(); tk.mark('B'); const b = tk.t; for (const [t, k, l] of [[.5, 'Digit6', 'Facecam'], [1, 'Shift+Digit3', 'Jib'], [1.5, 'Shift+Digit5', 'Player Desk'], [2, 'Digit8', 'Stage Wide'], [2.5, 'Digit5', 'Gameplay']]) { await tk.until(b + t); await tk.key(k, l); }
    await tk.until(b + 3); await tk.regions(); await p.evaluate(() => editor.playback.pause()); tk.mark('scrub'); const from = await p.evaluate(() => editor.playback.getCurrentTime()), to = 11.6;
    // drag across a six-second preview section: the next section is built on demand before the drag reaches it
    for (let i = 1; i <= 54; i++) { const u = i / 54, e = u * u * (3 - 2 * u); await p.evaluate((t) => editor.playback.seek({ time: t }), from + (to - from) * e); await d.step(1000 / 60); await tk.frame(); }
    tk.mark('scrub-end'); await p.evaluate(() => editor.playback.play()); await wait(tk, 300); await tk.until(b + 5.8); await tk.save({ cuts: await tk.cuts() }); await d.close();
  },
};
for (const k of (process.argv[2] || Object.keys(takes).join()).split(',')) await takes[k]();
process.exit();
