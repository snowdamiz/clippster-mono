// AI Video Editor film harness. The pages, dialogs, chat, timeline and export UI are the unmodified app source.
// Stand-ins: Tauri IPC (files, dialogs), the API server (scripted replies below) and the renderer sidecar's file operations.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { emit } from '@tauri-apps/api/event';
import { DOC, TITLE_LONG, TITLE_SHORT, PLAN1, PLAN2, MEDIA } from './fixture';
const W = window as any; W.__ipc = []; W.__errors = []; W.__log = [];
mockWindows('main');
const base = (p: string) => String(p).split(/[\\/]/).pop()!;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b64 = async (u: string) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; b.forEach((x) => (s += String.fromCharCode(x))); return btoa(s); };
const find = (p: string) => MEDIA.find((m) => m.path === p || base(m.path) === base(p));
W.__renderMs = 1500; W.__variantMs = 1200; W.__turnMs = [500, 500, 500, 500]; W.__planMs = 600;
async function sidecar(q: any) {
  if (q.op === 'render') for (let i = 1; i < 20; i++) { await wait(W.__renderMs / 20); await emit('hyperframes-message', { id: q.id, type: 'progress', progress: i / 20 }); }
  const r = await fetch('/__hf', { method: 'POST', body: JSON.stringify(q) }); const t = await r.text();
  await emit('hyperframes-message', r.ok ? { id: q.id, type: 'result', data: JSON.parse(t) } : { id: q.id, type: 'error', error: t });
}
const row = (m: any, i: number) => ({ id: 'c' + i, project_id: 'p1', name: m.name, project_name: 'Lantern Tide', file_path: m.path, duration: m.duration, status: 'completed', created_at: 1000 - i, user_id: 1 });
mockIPC(async (cmd, a: any) => {
  W.__ipc.push(cmd);
  switch (cmd) {
    case 'plugin:sql|load': return 'sqlite:film.db';
    case 'plugin:sql|select': { const s = String(a.query);
      if (/FROM clip_builds\s+WHERE status = 'completed'/.test(s)) return MEDIA.map((m, i) => ({ id: 'b' + i, clip_id: 'c' + i, file_path: m.path, thumbnail_path: '/media/' + m.thumb, duration: m.duration, aspect_ratios: '["16:9"]', status: 'completed', created_at: 1000 - i }));
      if (/FROM clips\s+WHERE id IN/.test(s)) return MEDIA.map(row);
      return []; }
    case 'plugin:sql|execute': return [1, 1];
    case 'plugin:path|join': return a.paths.join('\\').replace(/\\+/g, '\\');
    case 'plugin:path|dirname': return String(a.path).replace(/[\\/][^\\/]*$/, '');
    case 'plugin:path|resolve_directory': return 'D:\\Demo';
    case 'plugin:fs|exists': return !/\.\w+$/.test(a.path);
    case 'plugin:fs|read_file': return new Uint8Array([0]);
    case 'plugin:fs|stat': return { size: 9000000, isFile: true };
    case 'hyperframes_workspace_dir': return 'D:\\Demo\\ws';
    case 'hyperframes_request': void sidecar(a.request); return null;
    case 'inspect_ai_media': { const m = find(a.path)!; return { kind: 'video', duration: m.duration, width: 1920, height: 1080, hasAudio: true, contentHash: m.hash }; }
    case 'encode_image_for_ai': return b64('/media/' + (base(a.path).replace(/^.*?([\w-]+\.jpg)$/, '$1')) ).catch(() => '');
    case 'generate_thumbnail_at_timestamp': return find(a.videoPath)?.thumb ?? 'finish.jpg';
    case 'measure_video': { const m = find(a.input.path)!; const n = Math.ceil(m.duration / 4); return { duration: m.duration, width: 1920, height: 1080, fps: 30, frameCount: m.duration * 30, cutThreshold: 1, shots: Array.from({ length: n }, (_, i) => ({ index: i, start: i * 4, end: Math.min(m.duration, i * 4 + 4), duration: 4, motion: .5, brightness: .3, saturation: .5, transitionIn: i ? 'continuous' : 'start' })) }; }
    case 'extract_video_chunk_for_analysis': return 'D:\\Demo\\chunk.mp4';
    case 'get_video_server_port': return Number(location.port);
    case 'build_editor_export_variants': W.__variantArgs = a; await wait(W.__variantMs); return a.aspectRatios.map((r: string) => a.videoPath.replace('.mp4', `-${r.replace(':', 'x')}.mp4`));
    default: return null;
  }
}, { shouldMockEvents: true });
(window as any).__TAURI_INTERNALS__.convertFileSrc = (p: string) => (/^(data:|https?:|\/)/.test(p) ? p : '/media/' + base(p));
W.__emitLayers = null;

const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../fonts.css'); await import('../style.css'); await import('./film.css');
const { default: api } = await import('@/services/api');

// ---- Scripted API stand-in: same routes, shapes and credit numbers as AIVideoController --------------------------
const policy = await (await fetch('/__policy')).json(); W.__policy = policy;
const now = () => new Date().toISOString(); let mid = 100;
const S: any = (W.__S = { sessions: {} as Record<string, any>, runs: {} as Record<string, any>, seq: 6, run: 0, ledger: [] as any[] });
const msg = (role: string, content: string, metadata: any = null) => ({ id: ++mid, role, content, metadata, inserted_at: now() });
const comp = async (n: string) => (await fetch('/__comp/' + n)).text();
const call = (name: string, args: any) => ({ id: 'call' + ++mid, name, arguments: args });
const script: Record<string, (r: any) => Promise<any[]>> = {
  generate: async () => [
    { type: 'tools', text: 'Opening on the last gate, then the run from the start.', calls: [call('write_file', { path: 'compositions/title.html', content: await comp('title.html') }), call('write_file', { path: 'compositions/split.html', content: await comp('split.html') }), call('write_file', { path: 'compositions/end-card.html', content: await comp('end-card.html') }), call('set_edit', { document: DOC(TITLE_LONG) })] },
    { type: 'tools', text: '', calls: [call('check', {})] },
    { type: 'tools', text: '', calls: [call('snapshot', { times: [1, 3, 7, 14, 18, 24, 28] })] },
    { type: 'finish', message: 'Your 30 second cut is ready. It opens on the finish, titles the start, and ends on the final time.' }],
  revise: async (r) => { const d = JSON.parse(JSON.stringify(S.sessions[r.session].document)); d.overlays.find((o: any) => o.id === 'title').variables.text = TITLE_SHORT; return [
    { type: 'tools', text: '', calls: [call('set_edit', { document: d })] }, { type: 'tools', text: '', calls: [call('check', {})] },
    { type: 'finish', message: 'Done. The title is now BEAT THE CLOCK, over the same shot.' }]; },
};
const clone = (x: any) => JSON.parse(JSON.stringify(x));
api.defaults.adapter = async (config: any) => {
  const url = String(config.url), m = config.method, body = config.data ? JSON.parse(config.data) : null; W.__log.push(m + ' ' + url);
  const ok = (data: any) => ({ data: clone(data), status: 200, statusText: 'OK', headers: {}, config }) as any; let k: any;
  await wait(20);
  if (url === '/ai/video/policy') return ok(policy);
  if (url === '/user/creator-profiles') return ok({ profiles: [] });
  if (url === '/ai/video/sessions' && m === 'get') return ok({ sessions: Object.values(S.sessions).map((s: any) => ({ ...s })) });
  if (url === '/ai/video/sessions' && m === 'post') { const id = ++S.seq; S.sessions[id] = { id, name: null, status: 'draft', media_items: [], reference: null, reference_blueprint: null, aspect_ratio: null, motion_graphics: 'light', playbook_enabled: false, creator_profile_id: null, source_index: {}, speech_index: null, document: null, composition_files: null, thumbnail_url: null, running_run: null, messages: [], inserted_at: now(), updated_at: now(), ...body }; return ok(S.sessions[id]); }
  if ((k = /^\/ai\/video\/sessions\/(\d+)(\/.*)?$/.exec(url))) { const s = S.sessions[k[1]], sub = k[2];
    if (!sub && m === 'get') return ok(s);
    if (!sub && m === 'patch') { Object.assign(s, body, { updated_at: now() }); return ok(s); }
    if (sub === '/label-source') { const segments = body.segments.map((g: any) => ({ ...g, quality: 'good', hero: .8 })); (s.source_index[body.content_hash] ??= {})[body.chunk_key] = { segments }; return ok({ segments }); }
    if (sub === '/plan') { await wait(W.__planMs); const n = s.messages.filter((x: any) => x.role === 'user').length, r = [PLAN1, PLAN2][Math.min(n, 1)];
      s.messages.push(msg('user', body.message, { phase: 'plan' }), msg('assistant', r.message, { phase: 'plan', plan: r.plan })); s.aspect_ratio = '16:9'; S.ledger.push({ kind: 'plan', credits: 0 }); return ok(s); }
    if (sub === '/runs') { const cost = policy.credits[body.kind], id = ++S.run; S.runs[id] = { id, kind: body.kind, session: k[1], request: body.request, step: 0, credits_charged: cost, steps: null }; S.runs[id].steps = await script[body.kind](S.runs[id]); S.ledger.push({ kind: body.kind, credits: cost }); s.messages.push(msg('user', body.request, { run_id: id })); return ok({ run: { ...S.runs[id], steps: undefined } }); } }
  if ((k = /^\/ai\/video\/runs\/(\d+)\/(\w+)$/.exec(url))) { const r = S.runs[k[1]], s = S.sessions[r.session];
    if (k[2] === 'turn') { W.__results = [...(W.__results ?? []), ...(body.results ?? [])]; await wait(W.__turnMs[Math.min(r.step, W.__turnMs.length - 1)]); return ok(r.steps[r.step++]); }
    if (k[2] === 'complete') { Object.assign(s, { document: body.document, composition_files: body.composition_files, status: 'ready', updated_at: now() }); s.messages.push(msg('assistant', r.steps.at(-1).message, { run_id: r.id })); return ok({ run: r, session: s }); }
    if (k[2] === 'fail') { W.__errors.push('run failed: ' + body.reason); return ok({}); } }
  return ok({});
};
const { default: FilmApp } = await import('./FilmApp.vue');
const Empty = { render: () => null };
const router = createRouter({ history: createMemoryHistory(), routes: [
  { path: '/ai-video', component: () => import('@/pages/AIVideoCreator.vue') },
  { path: '/ai-video/session', component: () => import('@/pages/AIVideoSession.vue'), meta: { noLayout: true } },
  { path: '/:p(.*)*', component: Empty } ] });
await Promise.all([import('@/pages/AIVideoCreator.vue'), import('@/pages/AIVideoSession.vue')]);
const q = new URLSearchParams(location.search);
if (localStorage.getItem('film_state')) { const st = JSON.parse(localStorage.getItem('film_state')!); Object.assign(S, st); mid = 5000; }
try { W.__inventories = await (await fetch('/frames/inventories.json')).json(); } catch {}
await router.push(q.get('to') || '/ai-video');
const app = createApp(FilmApp); app.use(createPinia());
const { useAuthStore } = await import('@/stores/auth');
const auth: any = useAuthStore();
auth.user = { id: 1, name: 'NOVA', email: 'nova@example.com', subscription: { tier: 'starter', status: 'active', end_date: '2027-12-31T00:00:00Z', is_active: true } };
app.use(router);
app.config.errorHandler = (e) => { W.__errors.push(String((e as any)?.stack || e)); console.error(e); };
W.__access = (await import('@/utils/aiVideoAccess')).canAccessAIVideo(auth.user);
W.__compile = await import('@/ai-video/compiler/compile'); W.__validate = await import('@/ai-video/director/validate');
await document.fonts.ready; await Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)));
app.mount('#app'); W.__router = router;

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
