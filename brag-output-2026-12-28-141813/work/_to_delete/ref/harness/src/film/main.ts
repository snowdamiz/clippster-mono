// Film harness entry. Mocks Tauri IPC BEFORE any app module loads; everything else is the real app code.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';

const W = window as any;
const ipcLog: Array<{ cmd: string; args: unknown; t: number }> = [];
W.__ipcLog = ipcLog;
W.__devicePlatform = new URLSearchParams(location.search).get('devices') || 'browser';

async function post(url: string, payload: unknown, raw = false) {
  const r = await fetch(url, {
    method: 'POST',
    body: raw ? (payload as BodyInit) : JSON.stringify(payload),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'bridge error');
  return j;
}

const WIN_PICTURES = 'C:\\Users\\demo\\Pictures\\creator-frame.png';

mockWindows('main');
mockIPC(
  async (cmd, args: any) => {
    const entry = { cmd, args: cmd === 'studio_save_recording' ? { bytes: `<${args?.bytes?.length} bytes>` } : args, t: performance.now() };
    ipcLog.push(entry);
    switch (cmd) {
      case 'plugin:sql|load':
        return args?.db ?? 'sqlite:clippster_v25_dev.db';
      case 'plugin:sql|execute':
        return post('/__film/sql', { cmd: 'execute', query: args.query, values: args.values });
      case 'plugin:sql|select':
        return post('/__film/sql', { cmd: 'select', query: args.query, values: args.values });
      case 'plugin:sql|close':
        return true;

      case 'studio_list_devices':
        // client/src-tauri/src/studio/devices.rs. Non-Windows build returns only the display entry.
        // ?devices=windows reproduces the Windows shape (dshow names, no browserDeviceId).
        if (W.__devicePlatform === 'windows') {
          return [
            { id: 'desktop', label: 'Full Desktop', kind: 'display' },
            { id: 'video=Studio Cam (USB)', label: 'Studio Cam (USB)', kind: 'camera' },
            { id: 'audio=Desk Mic (USB)', label: 'Desk Mic (USB)', kind: 'microphone' },
          ];
        }
        return [{ id: 'desktop', label: 'Full Desktop', kind: 'display' }];

      case 'studio_save_recording': {
        const bytes = new Uint8Array(args.bytes as number[]);
        const r = await post('/__film/save', bytes, true);
        W.__savedRecording = r;
        // recorder.rs save_recording_bytes return shape
        return { filePath: r.filePath, duration: r.duration, width: r.width, height: r.height, frameRate: 30.0, fileSize: r.fileSize, codec: 'vp9' };
      }
      case 'studio_finalize_recording': {
        // finalize.rs: no intro/outro -> returns recording_path unchanged
        const c = args.config;
        if (!c.introPath && !c.outroPath) return c.recordingPath;
        throw new Error('fixture: intro/outro concat not emulated');
      }
      case 'generate_thumbnail':
        return (await post('/__film/thumb', { videoPath: args.videoPath })).path;
      case 'read_file_as_data_url':
        return (await post('/__film/dataurl', { filePath: args.filePath })).url;

      case 'plugin:dialog|open':
        return WIN_PICTURES; // native file picker is not rendered; fixture returns the chosen file
      case 'plugin:global-shortcut|is_registered':
        return false;
      case 'plugin:global-shortcut|register':
      case 'plugin:global-shortcut|unregister':
        return null;
      case 'plugin:event|listen':
        return Math.floor(Math.random() * 1e6);
      default:
        return null;
    }
  },
  { shouldMockEvents: true }
);
W.__TAURI_INTERNALS__.convertFileSrc = (p: string) => '/media/' + encodeURIComponent(p.split(/[\\/]/).pop() || p);

// ── Device fixtures ───────────────────────────────────────────────────────────
// Chrome runs with --use-file-for-fake-video-capture / --use-file-for-fake-audio-capture,
// so getUserMedia returns real MediaStreams from the fictional presenter files.
// Only the device LABELS are renamed (Chrome calls them "fake_device_0" etc.).
const md = navigator.mediaDevices;
const origEnum = md.enumerateDevices.bind(md);
const LABELS: Record<string, string[]> = {
  videoinput: ['Studio Cam (USB)'],
  audioinput: ['Desk Mic (USB)', 'Headset Microphone', 'Line In (Audio Interface)'],
};
md.enumerateDevices = async () => {
  const list = await origEnum();
  const seen: Record<string, number> = {};
  return list.map((d) => {
    const i = (seen[d.kind] = (seen[d.kind] ?? -1) + 1);
    const label = LABELS[d.kind]?.[i] ?? d.label;
    return { deviceId: d.deviceId, groupId: d.groupId, kind: d.kind, label, toJSON() { return this; } } as MediaDeviceInfo;
  });
};

// Screen share fixture: the OS/WebView picker cannot be rendered headless, and Chrome's fake
// display source is a test pattern. getDisplayMedia returns a real MediaStream captured from the
// fictional slide deck (video + its audio). Cursor-constraint behaviour matches what headless
// Chrome 158 reported for a real getDisplayMedia track (settings.cursor === 'never' after apply).
md.getDisplayMedia = async (constraints?: DisplayMediaStreamOptions) => {
  W.__displayConstraints = constraints;
  const v = document.createElement('video');
  v.src = '/media/slides.mp4';
  v.loop = true;
  v.playsInline = true;
  v.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0';
  document.body.appendChild(v);
  await v.play();
  W.__slidesVideo = v;
  const s = (v as any).captureStream() as MediaStream;
  for (let i = 0; i < 50 && (!s.getVideoTracks().length || !s.getAudioTracks().length); i++) await new Promise((r) => setTimeout(r, 50));
  const track = s.getVideoTracks()[0];
  let cursor = (constraints?.video as any)?.cursor ?? 'always';
  Object.defineProperty(track, 'label', { value: 'Screen 1' });
  const gs = track.getSettings.bind(track);
  track.getSettings = () => ({ ...gs(), displaySurface: 'monitor', cursor } as any);
  track.applyConstraints = async (c?: any) => {
    const want = c?.cursor ?? c?.advanced?.[0]?.cursor;
    if (want) cursor = want;
  };
  return new MediaStream([track, ...s.getAudioTracks()]);
};

const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../fonts.css');
await import('../style.css');
const { default: FilmApp } = await import('./FilmApp.vue');

const Empty = { render: () => null };
// Same paths and names as client/src/router/index.ts
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/studio/record', name: 'studio-record-home', component: Empty },
    { path: '/studio/record/session', name: 'studio-record-session', component: Empty },
    { path: '/editor', name: 'editor', component: Empty },
    { path: '/:p(.*)*', component: Empty },
  ],
});
router.push('/studio/record');
await router.isReady();
const app = createApp(FilmApp);
app.use(createPinia());
app.use(router);
app.config.warnHandler = (msg) => { W.__warns = (W.__warns || []).concat(msg); };
app.config.errorHandler = (err) => { W.__errors = (W.__errors || []).concat(String(err)); console.error(err); };
app.mount('#app');
W.__router = router;
W.__ready = true;
