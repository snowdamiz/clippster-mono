// Film harness entry. Everything mounted is the real app source; only the backend, OS and devices are local fixtures.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
const W = window as any;
W.__ipc = [];
mockWindows('main');
mockIPC(async (cmd, args: any) => {
  W.__ipc.push(cmd);
  switch (cmd) {
    case 'plugin:sql|load': return 'sqlite:film.db';
    case 'plugin:sql|select': return [];
    case 'plugin:sql|execute': return [1, 1];
    case 'studio_list_devices': return [{ id: 'desktop', label: 'Full Desktop', kind: 'display' }];
    case 'plugin:dialog|save': return 'C:\\Users\\nova\\Videos\\' + (args.options?.defaultPath || 'file');
    case 'plugin:fs|write_file': {
      const r = await fetch('/__film/write', { method: 'POST', body: args as any });
      return r.ok ? null : null;
    }
    case 'studio_save_recording': {
      const r = await fetch('/__film/recording', { method: 'POST', body: new Uint8Array(args.bytes) as any });
      return r.json();
    }
    case 'studio_finalize_recording': return args.config.recordingPath;
    case 'plugin:global-shortcut|is_registered': return false;
    case 'plugin:event|listen': return Math.floor(performance.now());
    default: return null;
  }
}, { shouldMockEvents: true });

// Feeds: real MediaStreams captured from canvases that the driver paints frame by frame.
const feeds: any = (W.__feeds = {});
for (const [k, w, h] of [['camera', 1152, 864], ['screen', 1152, 864]] as any) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
  feeds[k] = { c, g, streams: [] };
}
W.__paintFeed = async (k: string, url: string) => {
  const im = new Image(); im.src = url; await im.decode();
  feeds[k].g.drawImage(im, 0, 0, feeds[k].c.width, feeds[k].c.height);
};
const md = navigator.mediaDevices;
const dev = (deviceId: string, kind: string, label: string) => ({ deviceId, kind, label, groupId: 'g', toJSON() { return this; } }) as any;
md.enumerateDevices = async () => [dev('cam1', 'videoinput', 'Studio Cam (USB)'), dev('mic1', 'audioinput', 'Desk Mic (USB)')];
md.getUserMedia = async (c?: any) => {
  const s = new MediaStream();
  if (c?.video) feeds.camera.c.captureStream(W.__live ? 30 : 60).getTracks().forEach((t: any) => s.addTrack(t));
  if (c?.audio) { const a = new AudioContext(); const d = a.createMediaStreamDestination(); d.stream.getTracks().forEach((t) => s.addTrack(t)); }
  return s;
};
md.getDisplayMedia = async () => {
  const s = feeds.screen.c.captureStream(W.__live ? 30 : 60) as MediaStream;
  const t = s.getVideoTracks()[0];
  Object.defineProperty(t, 'label', { value: 'Wave Lab - sketch' });
  const gs = t.getSettings.bind(t);
  t.getSettings = () => ({ ...gs(), displaySurface: 'monitor', cursor: 'never' }) as any;
  t.applyConstraints = async () => {};
  return s;
};

const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../fonts.css'); await import('../style.css'); await import('./film.css');
const { default: api } = await import('@/services/api');

// Local stand-in for OverlayController (same routes, fields, revision check and limits the UI relies on).
const now = () => new Date().toISOString();
const db: any = (W.__db = JSON.parse(localStorage.getItem('film_db') || '{"seq":0,"rows":[]}'));
const store = () => localStorage.setItem('film_db', JSON.stringify(db));
W.__chat = null; W.__latency = 60;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
api.defaults.adapter = async (config: any) => {
  const url = String(config.url), m = config.method, body = config.data ? JSON.parse(config.data) : null;
  const ok = (data: any) => ({ data, status: 200, statusText: 'OK', headers: {}, config }) as any;
  if (url === '/overlays/chat') { await wait(W.__chatLatency ?? 500); return ok(W.__chat); }
  if (url === '/overlays' && m === 'get') { await wait(W.__latency);
    return ok({ items: [...db.rows].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).map(({ document: _d, ...r }: any) => r) }); }
  if (url === '/overlays' && m === 'post') { await wait(W.__latency);
    const row = { id: ++db.seq, kit: !!body.kit, name: body.name, document: body.document, thumbnail: body.thumbnail, revision: 1, updated_at: now() };
    db.rows.push(row); store(); return ok(row); }
  const id = +(url.split('/')[2] || 0), row = db.rows.find((r: any) => r.id === id);
  if (row && m === 'get') { await wait(W.__latency); return ok(JSON.parse(JSON.stringify(row))); }
  if (row && m === 'put') { await wait(W.__latency); if (row.revision !== body.revision) throw Error('conflict');
    Object.assign(row, { name: body.name, document: body.document, thumbnail: body.thumbnail, revision: row.revision + 1, updated_at: now() }); store(); return ok(row); }
  if (row && m === 'delete') { db.rows = db.rows.filter((r: any) => r !== row); store(); return ok({ deleted: true }); }
  return ok({});
};
const { default: FilmApp } = await import('./FilmApp.vue');
const Empty = { render: () => null };
const router = createRouter({ history: createMemoryHistory(), routes: [
  { path: '/overlay-creator', name: 'overlay-projects', component: () => import('@/overlay/Projects.vue') },
  { path: '/overlay-creator/edit/:id', name: 'overlay-editor', component: () => import('@/overlay/Editor.vue'), meta: { noLayout: true } },
  { path: '/studio/record/session', name: 'studio-record-session', component: () => import('@/pages/StudioRecordingSession.vue'), meta: { noLayout: true } },
  { path: '/studio/record', name: 'studio-record-home', component: Empty },
  { path: '/:p(.*)*', component: Empty },
] });
await Promise.all([import('@/overlay/Projects.vue'), import('@/overlay/Editor.vue'), import('@/pages/StudioRecordingSession.vue')]);
await router.push(new URLSearchParams(location.search).get('to') || '/overlay-creator');
const app = createApp(FilmApp); const pinia = createPinia(); app.use(pinia);
const { useAuthStore } = await import('@/stores/auth');
const auth: any = useAuthStore();
auth.user = { id: 1, name: 'NOVA', email: 'nova@example.com', subscription: { tier: 'creator', status: 'active', end_date: '2027-12-31T00:00:00Z', is_active: true } };
app.use(router);
app.config.errorHandler = (e) => { (W.__errors ||= []).push(String((e as any)?.stack || e)); console.error(e); };
W.__kits = await import('@/overlay/kits'); W.__lib = await import('@/overlay/library'); W.__exp = await import('@/overlay/export'); W.__render = await import('@/overlay/render');
W.__access = (await import('@/utils/aiVideoAccess')).canAccessCreatorTools(auth.user);
await document.fonts.ready; await Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)));
app.mount('#app'); W.__router = router; W.__auth = auth;

// Frame clock for CSS transitions and animations, plus the film cursor (kept above modal dialogs).
const seen = new WeakMap<Animation, number>();
W.__anim = (t: number) => { for (const a of document.getAnimations()) {
  if (!seen.has(a)) { seen.set(a, t - 16); a.pause(); }
  const e = t - seen.get(a)!, end = Number(a.effect?.getComputedTiming().endTime ?? 0);
  if (Number.isFinite(end) && e >= end) { a.finish(); } else a.currentTime = e; } };
const cur = document.createElement('div'); cur.id = 'film-cursor'; cur.setAttribute('popover', 'manual');
cur.innerHTML = '<i></i><svg width="25" height="31" viewBox="0 0 24 30"><path d="M3 2 L3 23.5 L8.3 18.6 L11.9 27 L15.8 25.3 L12.2 17.1 L19.6 17.1 Z" fill="#fff" stroke="#0a0c10" stroke-width="1.7" stroke-linejoin="round"/></svg>';
document.body.append(cur); (cur as any).showPopover(); let dialogs = 0;
W.__raise = () => { (cur as any).hidePopover(); (cur as any).showPopover(); };
W.__cursor = (x: number, y: number, press: number, ring: number, show = 1, ox = 0, oy = 0) => {
  const n = document.querySelectorAll('dialog[open],[role=dialog]').length;
  if (n !== dialogs) { dialogs = n; (cur as any).hidePopover(); (cur as any).showPopover(); }
  cur.style.transform = `translate(${x}px,${y}px)`; cur.style.opacity = String(show);
  (cur.children[1] as any).style.transform = `scale(${1 - 0.14 * press})`;
  const r = cur.children[0] as HTMLElement; r.style.opacity = String(ring > 0 && ring < 1 ? 0.75 * (1 - ring) : 0); r.style.transform = `translate(-50%,-50%) translate(${ox}px,${oy}px) scale(${0.35 + ring * 0.9})`;
};
W.__cursor(-60, -60, 0, 0, 0);
W.__ready = true;
