import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { PROMPTS, CLIPS, RAW } from './fixtures';
const view = new URLSearchParams(location.search).get('view') || 'creators';
mockWindows('main');
const file = (p: string) => '/media/' + (String(p).split(/[\\/]/).pop() || '').replace('canyon-cup-final.mp4', 'gameplay.mp4');
const dataUrl = async (p: string) => { const b = await (await fetch(file(p))).blob(); return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); };
mockIPC(async (cmd, a: any) => {
  if (cmd === 'plugin:sql|load') return 'sqlite:fixture.db';
  if (cmd === 'plugin:sql|execute') return [0, 0];
  if (cmd === 'plugin:sql|select') {
    const q = String(a.query); ((window as any).__sql ||= []).push(q.replace(/\s+/g,' ').slice(0,140));
    if (/FROM prompts/.test(q)) return PROMPTS;
    if (/clip_versions cv/.test(q) && /FROM clips c/.test(q)) return JSON.parse(JSON.stringify(CLIPS));
    if (/FROM clip_segments/.test(q)) { const c = CLIPS.find((x) => x.current_version_id === a.values?.[0]); return c ? [{ id: 'g' + c.id, clip_version_id: c.current_version_id, segment_index: 0, start_time: c.start_time, end_time: c.end_time, duration: c.duration, transcript: null, created_at: 0 }] : []; }
    if (/FROM raw_videos/.test(q)) return [RAW];
    return [];
  }
  if (cmd === 'get_platform') return 'windows';
  if (cmd === 'get_video_server_port') return 5999;
  if (cmd === 'plugin:event|listen') return 1;
  if (cmd === 'plugin:window|is_maximized') return false;
  if (cmd === 'read_file_as_data_url') return dataUrl(a.filePath);
  if (cmd === 'file_exists' || cmd === 'check_file_exists') return true;
  ((window as any).__ipc ||= []).push([cmd, a]);
  return null;
}, { shouldMockEvents: true } as any);
(window as any).__TAURI_INTERNALS__.convertFileSrc = file;
// The fixture recording is 8 hours long; the stand-in file is not.
if (view === 'project') {
  Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get() { return 28800; } });
}
for (const w of [400, 500, 600, 700]) await import(/* @vite-ignore */ `/node_modules/@fontsource/inter/${w}.css`);
await import('@fontsource/jetbrains-mono/400.css');
const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../src/style.css');
const { waveformService: W } = await import('../src/services/waveformService') as any;
W.loadAudio = async () => ({ channelData: new Float32Array(2), sampleRate: 8000, duration: 28800 });
W.getPeaksForRange = async (_p: string, o: any) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; let e = .4; return Array.from({ length: o.pixelWidth }, (_, i) => { if (i % 9 === 0) e = .22 + r() * .5; const hot = [.05, .152, .267, .363, .44].some((c) => Math.abs(i / o.pixelWidth - c) < .006) ? .4 : 0; const v = Math.min(.95, e * (.45 + r() * .7) + hot); return { min: -v, max: v }; }); };
const App = (await import('./FilmApp.vue')).default;
const { vTooltip } = await import('../src/directives/tooltip');
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { render: () => null } }] });
await router.push(view === 'project' ? '/projects' : '/creators');
const app = createApp(App, { view });
app.directive('tooltip', vTooltip as any);
app.use(createPinia()).use(router);
app.config.errorHandler = (e: any) => { ((window as any).__errors ||= []).push(String(e?.stack || e)); console.error(e); };
app.mount('#app');
(window as any).__ready = true;
