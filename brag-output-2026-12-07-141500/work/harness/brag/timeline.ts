// The film's timeline. render(frame) is a pure function of time: it sets the
// real components' state (through window.__film), the camera and the overlay.
import { nextTick } from 'vue';
import { film, PUBLISHED, scheduledFor, CAPTION, CLIPS } from './mocks/fixtures';
import { ov } from './ov';

export const FPS = 30;
export const DURATION = 25;

// ---------- easing / helpers ----------
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** 0→1 fade in over [a, a+fi], hold, 1→0 over [b-fo, b]. */
const win = (t: number, a: number, b: number, fi = 0.25, fo = 0.25) =>
  Math.min(easeOut(prog(t, a, a + fi)), 1 - ease(prog(t, b - fo, b)));

const dayISO = (d: number) => new Date(2026, 11, d).toISOString();
const DEC10 = dayISO(10);
const DEC3 = dayISO(3);
const clip = CLIPS[0];

// ---------- DOM lookups (screen space, after camera) ----------
const $ = (sel: string, root: ParentNode = document) => root.querySelector(sel) as HTMLElement | null;
const dlg = () => $('#portal [role=dialog]');
const byText = (sel: string, text: string, root: ParentNode | null = document) =>
  root ? (Array.from(root.querySelectorAll(sel)).find((e) => e.textContent?.includes(text)) as HTMLElement | undefined) ?? null : null;
type P = { x: number; y: number };
const center = (el: HTMLElement | null, dx = 0.5, dy = 0.5): P | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width * dx, y: r.top + r.height * dy };
};
const T: Record<string, () => P | null> = {
  offA: () => ({ x: 760, y: 640 }),
  row0: () => center($(`#app [title^="${clip.name} —"]`), 0.25, 0.5),
  dec10: () => center($(`#app [data-calendar-date="${DEC10}"]`), 0.5, 0.55),
  dec3: () => center($(`#app [data-calendar-date="${DEC3}"]`), 0.5, 0.55),
  ig: () => center(byText('button[role=checkbox]', 'Instagram', dlg()), 0.35),
  tt: () => center(byText('button[role=checkbox]', 'TikTok', dlg()), 0.35),
  yt: () => center(byText('button[role=checkbox]', 'YouTube', dlg()), 0.35),
  sel0: () => center((dlg()?.querySelectorAll('button[role=combobox]')[0] as HTMLElement) ?? null, 0.3),
  sel1: () => center((dlg()?.querySelectorAll('button[role=combobox]')[1] as HTMLElement) ?? null, 0.3),
  sel2: () => center((dlg()?.querySelectorAll('button[role=combobox]')[2] as HTMLElement) ?? null, 0.3),
  caption: () => center($('textarea', dlg() ?? document), 0.3, 0.4),
  sw: () => center($('#schedule-same-time')),
  time0: () => center((dlg()?.querySelectorAll('button[aria-haspopup=dialog]')[0] as HTMLElement) ?? null, 0.4),
  time1: () => center((dlg()?.querySelectorAll('button[aria-haspopup=dialog]')[1] as HTMLElement) ?? null, 0.4),
  time2: () => center((dlg()?.querySelectorAll('button[aria-haspopup=dialog]')[2] as HTMLElement) ?? null, 0.4),
  submit: () => center($('#portal footer button:last-of-type'), 0.5),
  week: () => center(byText('#app button', 'Week')),
  aside: () => ({ x: 1000, y: 650 }),
};

// Cursor keys: [time the cursor arrives, target, click?]
type K = { t: number; k: string; click?: boolean; dur?: number };
const KEYS: K[] = [
  { t: 3.0, k: 'offA' },
  { t: 3.45, k: 'row0', click: true },
  { t: 4.75, k: 'dec10', dur: 1.15 },
  { t: 6.1, k: 'ig', click: true },
  { t: 6.55, k: 'tt', click: true },
  { t: 7.0, k: 'yt', click: true },
  { t: 7.95, k: 'sel0', click: true },
  { t: 8.4, k: 'sel1', click: true },
  { t: 8.85, k: 'sel2', click: true },
  { t: 9.3, k: 'caption', click: true },
  { t: 12.6, k: 'sw', click: true },
  { t: 13.15, k: 'time0', click: true },
  { t: 13.6, k: 'time1', click: true },
  { t: 14.05, k: 'time2', click: true },
  { t: 14.9, k: 'submit', click: true },
  { t: 17.8, k: 'dec10', click: true },
  { t: 20.2, k: 'dec3', click: true },
  { t: 22.1, k: 'week', click: true },
  { t: 23.0, k: 'aside' },
];
const last: Record<string, P> = {};
const resolve = (k: string): P => {
  const p = T[k]();
  if (p) last[k] = p;
  return last[k] ?? { x: 640, y: 360 };
};
function cursorAt(t: number) {
  if (t < KEYS[0].t) return null;
  let i = 0;
  while (i + 1 < KEYS.length && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const pa = resolve(a.k);
  if (!b) return pa;
  const dur = b.dur ?? Math.min(0.5, (b.t - a.t) * 0.8);
  const k = ease(prog(t, b.t - dur, b.t));
  if (k <= 0) return pa;
  const pb = resolve(b.k);
  // a gentle arc for long moves
  const arc = Math.sin(Math.PI * k) * Math.min(40, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.08);
  return { x: lerp(pa.x, pb.x, k), y: lerp(pa.y, pb.y, k) - arc };
}

// ---------- camera keyframes: [t, scale, tx, ty] ----------
const CAM: [number, number, number, number][] = [
  [0, 1, 0, 0], [5.15, 1, 0, 0], [5.85, 1.08, -306, -48], [15.35, 1.08, -306, -48],
  [15.6, 1.08, -306, -48], [16.15, 1, 0, 0], [17.95, 1, 0, 0], [18.55, 1.2, -256, -100], [21.9, 1.2, -256, -100], [22.45, 1, 0, 0], [99, 1, 0, 0],
];
function cam(t: number) {
  let i = 0;
  while (i + 1 < CAM.length && CAM[i + 1][0] <= t) i++;
  const a = CAM[i], b = CAM[i + 1] ?? a;
  const k = b === a ? 0 : ease(prog(t, a[0], b[0]));
  return { s: lerp(a[1], b[1], k), x: lerp(a[2], b[2], k), y: lerp(a[3], b[3], k) };
}

// ---------- state ----------
const dialogData = {
  clipId: clip.id, clipName: clip.name, mediaUrl: clip.path, thumbnailUrl: clip.thumb,
  duration: clip.dur, projectName: 'Apex stream VODs', selectedDate: DEC10,
};
const ACC = { instagram: 'org:101', tiktok: 'org:103', youtube: 'org:104' };

function applyState(t: number) {
  film.viewMode = t >= 22.1 ? 'week' : 'month';
  film.showSidebar = true;
  film.dialogData = t >= 5.0 && t < 15.7 ? dialogData : null;
  film.dialogOpen = t >= 5.0 && t < 15.7;
  // posts: before → after Schedule (pending, pre-upload) → after upload (scheduled)
  film.posts = t < 15.45 ? [PUBLISHED] : t < 16.9 ? [PUBLISHED, ...scheduledFor('pending')] : [PUBLISHED, ...scheduledFor('scheduled')];
  film.selectedDay = t >= 22.1 ? null : t >= 20.2 ? DEC3 : t >= 17.8 ? DEC10 : null;

  const d = film.d;
  const pl: string[] = [];
  if (t >= 6.1) pl.push('instagram');
  if (t >= 6.55) pl.push('tiktok');
  if (t >= 7.0) pl.push('youtube');
  d.platforms = pl;
  d.globalTime = '15:15'; // ScheduleClipDialog default: now (2:05 PM) + 1h, rounded up to the next 15 min
  d.accounts = {
    ...(t >= 7.95 ? { instagram: ACC.instagram } : {}),
    ...(t >= 8.4 ? { tiktok: ACC.tiktok } : {}),
    ...(t >= 8.85 ? { youtube: ACC.youtube } : {}),
  };
  d.same = t < 12.6;
  // the dialog's own watcher seeds each platform time from the global time
  d.times = {
    instagram: t >= 13.15 ? '12:00' : '15:15',
    tiktok: t >= 13.6 ? '17:30' : '15:15',
    youtube: t >= 14.05 ? '19:00' : '15:15',
  };
  const typed = Math.round(CAPTION.length * prog(t, 9.4, 10.9));
  d.caption = CAPTION.slice(0, typed);
  d.scheduling = t >= 14.9 && t < 15.7;
  d.success = 0;
}

function applyOverlay(t: number) {
  // hero
  ov.scrim = t < 2.4 ? 0.94 : 0.94 * (1 - ease(prog(t, 2.4, 3.0)));
  ov.headline = win(t, 0.0, 2.75, 0.3, 0.3);
  ov.heroMeta = 1 - ease(prog(t, 2.2, 2.5));
  const row = T.row0();
  const thumb = row ? (document.querySelector(`#app [title^="${clip.name} —"] img`) as HTMLElement)?.getBoundingClientRect() : null;
  const big = { x: 320, y: 196, w: 640, h: 360 };
  const k = ease(prog(t, 2.35, 2.95));
  const to = thumb ? { x: thumb.left, y: thumb.top, w: thumb.width, h: thumb.height } : big;
  const pop = 0.96 + 0.04 * easeOut(prog(t, 0, 0.4));
  ov.hero = {
    x: lerp(big.x + (big.w * (1 - pop)) / 2, to.x, k), y: lerp(big.y + (big.h * (1 - pop)) / 2, to.y, k),
    w: lerp(big.w * pop, to.w, k), h: lerp(big.h * pop, to.h, k), r: lerp(16, 6, k),
    o: t < 2.95 ? 1 : 1 - prog(t, 2.95, 3.05),
  };

  ov.sideScrim = Math.min(ease(prog(t, 5.4, 5.9)), 1 - ease(prog(t, 15.35, 15.55)));
  ov.side = [
    { step: 'Step 1', title: 'Pick the platforms.', sub: 'Then a connected account for each one.', o: win(t, 5.7, 9.4) },
    { step: 'Step 2', title: 'Write the caption once.', sub: 'The same caption goes with each post.', o: win(t, 9.45, 11.5) },
    { step: 'Step 3', title: 'Same time for all platforms…', sub: 'That’s the default.', o: win(t, 11.55, 12.95) },
    { step: 'Step 3', title: '…or a time per platform.', sub: 'Each one at least 5 minutes ahead.', o: win(t, 13.0, 15.35) },
  ].filter((c) => c.o > 0);

  const pill = (text: string, a: number, b: number, x = 636, y = 628) => ({ text, html: text, x, y, o: win(t, a, b) });
  ov.pills = [
    pill('Drag the clip onto a future day.', 3.1, 5.05),
    pill('Three posts land on <span class="text-brand">Thursday</span>.', 16.05, 17.85),
    pill('<span class="text-brand">Scheduled</span> <span class="muted">— waiting for its time, not live yet.</span>', 18.6, 20.15, 560, 640),
    pill('<span class="text-success">Published</span> <span class="muted">— already posted.</span>', 20.35, 21.9, 560, 640),
  ].filter((p) => p.o > 0);

  ov.toasts = [
    { title: 'Successfully scheduled 3 posts', o: win(t, 15.75, 18.0, 0.22, 0.25) },
    { title: 'Upload complete - posts ready to publish', o: win(t, 16.9, 18.4, 0.22, 0.25) },
  ];
  ov.end = easeOut(prog(t, 22.6, 22.95));

  // cursor + click ripple
  const c = cursorAt(t);
  ov.cursor = c ? { x: c.x, y: c.y, o: Math.min(easeOut(prog(t, 3.0, 3.2)), 1 - prog(t, 22.6, 22.9)), down: false } : { x: 0, y: 0, o: 0, down: false };
  const dragging = t >= 3.45 && t < 4.95;
  ov.ripple = { x: 0, y: 0, r: 0, o: 0 };
  for (const key of KEYS) {
    if (!key.click) continue;
    const dt = t - key.t;
    if (dt >= 0 && dt < 0.4 && c) {
      ov.ripple = { x: c.x, y: c.y, r: 6 + 16 * easeOut(dt / 0.4), o: 0.9 * (1 - dt / 0.4) };
    }
    if (dt >= -0.04 && dt < 0.12) ov.cursor.down = true;
  }
  if (dragging) ov.cursor.down = true;

  // drag: the real sidebar ghost follows the cursor; hovered day uses the page's own rules
  if (dragging && c && t >= 3.55) {
    film.drag = { x: c.x, y: c.y };
    const el = document.elementFromPoint(c.x, c.y)?.closest('[data-calendar-date]') as HTMLElement | null;
    const date = el?.dataset.calendarDate ? new Date(el.dataset.calendarDate) : null;
    const today = new Date(2026, 11, 7);
    film.dragOverDay = date && date >= today ? date.toISOString() : null;
  } else {
    film.drag = null;
    film.dragOverDay = null;
  }
}

function applyDialogMotion(t: number) {
  const d = dlg();
  const overlay = document.querySelector('#portal div.fixed.inset-0') as HTMLElement | null;
  if (!d) return;
  // grow out of the Dec 10 cell, shrink away on submit success
  const cell = document.querySelector(`#app [data-calendar-date="${DEC10}"]`) as HTMLElement | null;
  const inK = ease(prog(t, 5.0, 5.45));
  const outK = ease(prog(t, 15.4, 15.5));
  if (cell) {
    d.style.scale = '1';
    const camS = cam(t).s;
    const cr = cell.getBoundingClientRect();
    const dr = d.getBoundingClientRect();
    const ox = (cr.left + cr.width / 2 - dr.left) / camS;
    const oy = (cr.top + cr.height / 2 - dr.top) / camS;
    d.style.transformOrigin = `${ox}px ${oy}px`;
  }
  const sc = lerp(0.12, 1, inK) * lerp(1, 0.96, outK);
  d.style.scale = String(sc);
  d.style.opacity = String(Math.min(clamp(inK * 1.8), 1 - outK));
  if (overlay) overlay.style.opacity = String(Math.min(inK, 1 - outK));
  // body scroll: reveal accounts/time/caption once three platforms are picked
  const body = d.querySelector('.overflow-y-auto') as HTMLElement | null;
  if (body) body.scrollTop = (body.scrollHeight - body.clientHeight) * ease(prog(t, 7.15, 7.7));
}

async function waitMedia() {
  const imgs = Array.from(document.images).filter((i) => !i.complete);
  await Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; })));
  await (document as any).fonts.ready;
}

async function seekVideo(t: number) {
  const v = document.getElementById('hero-video') as HTMLVideoElement | null;
  if (!v || t > 3.1) return;
  if (v.readyState < 2) await new Promise((r) => v.addEventListener('loadeddata', r, { once: true }));
  const target = 4.0 + t;
  if (Math.abs(v.currentTime - target) > 0.001) {
    await new Promise((r) => { v.addEventListener('seeked', r, { once: true }); v.currentTime = target; });
  }
}

const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export async function render(frame: number) {
  const t = frame / FPS;
  applyState(t);
  film.frame++;
  await nextTick();
  film.frame++; // re-apply after the dialog's own open-reset watcher
  await nextTick();
  const c = cam(t);
  document.documentElement.style.setProperty('--cam', `translate(${c.x}px, ${c.y}px) scale(${c.s})`);
  applyDialogMotion(t);
  applyOverlay(t);
  await nextTick();
  applyDialogMotion(t);
  await seekVideo(t);
  await waitMedia();
  await raf(); await raf();
  return { t };
}
(window as any).__render = render;
(window as any).__meta = { FPS, DURATION };
