// Film harness entry. Mocks Tauri IPC BEFORE any app module loads.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';

const ipcLog: Array<{ cmd: string; args: unknown }> = [];
(window as any).__ipcLog = ipcLog;
mockWindows('main');
mockIPC(
  async (cmd, args: any) => {
    ipcLog.push({ cmd, args: JSON.parse(JSON.stringify(args ?? null)) });
    switch (cmd) {
      case 'plugin:path|resolve_directory':
        return 'C:\\Users\\demo\\Videos';
      case 'plugin:path|join':
        return (args?.paths ?? []).join('\\');
      case 'get_video_server_port':
        return 0;
      case 'plugin:sql|load':
        return 'sqlite:fixture.db';
      case 'plugin:sql|select':
        return [];
      case 'plugin:sql|execute':
        return [0, 0];
      case 'plugin:event|listen':
        return Math.floor(Math.random() * 1e6);
      case 'build_editor_export_variants': {
        // Fixture: nothing is rendered here. Return the paths the Rust command
        // would write (`<stem>_<ratio with x>.mp4` beside the master).
        const stem = String(args.videoPath).replace(/\.mp4$/i, '');
        await new Promise((r) => setTimeout(r, (window as any).__variantDelay ?? 1200));
        return (args.aspectRatios as string[]).map((r) => `${stem}_${r.replace(':', 'x')}.mp4`);
      }
      default:
        return null;
    }
  },
  { shouldMockEvents: true }
);
(window as any).__TAURI_INTERNALS__.convertFileSrc = (p: string) =>
  p.startsWith('/media/') ? p : '/media/lantern-street-ep4.webm';

await import('@fontsource/inter/400.css');
await import('@fontsource/inter/500.css');
await import('@fontsource/inter/600.css');
await import('@fontsource/inter/700.css');
await import('@fontsource/jetbrains-mono/400.css');
const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../style.css');
await import('../fonts.css');
const { default: FilmApp } = await import('./FilmApp.vue');

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
});
const app = createApp(FilmApp);
app.use(createPinia());
app.use(router);
app.config.errorHandler = (err) => {
  (window as any).__errors = ((window as any).__errors || []).concat(String(err));
  console.error(err);
};
app.mount('#app');
(window as any).__ready = true;
