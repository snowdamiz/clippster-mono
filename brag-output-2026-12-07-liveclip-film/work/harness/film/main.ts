// Film harness entry. Mocks Tauri IPC BEFORE any app module loads.
import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { MEDIA } from './fixtures';

const ipcLog: Array<{ cmd: string; args: unknown }> = [];
(window as any).__ipcLog = ipcLog;
mockWindows('main');
mockIPC(async (cmd, args: any) => {
  ipcLog.push({ cmd, args });
  switch (cmd) {
    case 'read_file_as_data_url':
      // Fixture: video bytes are never read, so the post-schedule background
      // upload stays pending (no fake "upload complete"/"upload failed").
      if (String(args?.filePath || '').toLowerCase().endsWith('.mp4')) return new Promise(() => {});
      return MEDIA.buildThumb;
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
    default:
      return null;
  }
}, { shouldMockEvents: true });
(window as any).__TAURI_INTERNALS__.convertFileSrc = (p: string) =>
  p.startsWith('/media/') ? p : '/media/' + (p.split(/[\\/]/).pop() || p);

import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';

const { createApp } = await import('vue');
const { createPinia } = await import('pinia');
const { createRouter, createMemoryHistory } = await import('vue-router');
await import('../style.css');
const { default: FilmApp } = await import('./FilmApp.vue');

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
});
const app = createApp(FilmApp);
app.use(createPinia());
app.use(router);
app.config.warnHandler = (msg) => { (window as any).__warns = ((window as any).__warns || []).concat(msg); };
app.mount('#app');
(window as any).__ready = true;
