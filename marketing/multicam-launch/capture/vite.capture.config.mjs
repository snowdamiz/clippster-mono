// Serves the production client source untouched; only this folder's entry is added.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const client = path.resolve(here, '../../../client');
const need = createRequire(path.join(client, 'package.json'));
const vue = (await import(pathToFileURL(need.resolve('@vitejs/plugin-vue')).href)).default;
const pkg = (p) => path.resolve(client, '../packages', p, 'src/index.ts');
export default {
  root: client,
  configFile: false,
  clearScreen: false,
  plugins: [vue(), {
    name: 'capture-page',
    configureServer(s) {
      s.middlewares.use('/capture.html', async (_q, r) => {
        r.setHeader('content-type', 'text/html');
        r.end(await s.transformIndexHtml('/capture.html', `<!doctype html><html class="dark platform-windows"><head><title>Clippster</title></head><body class="dark"><div id="app" style="height:100vh"></div><script type="module" src="/@fs/${here}/main.ts"></script></body></html>`));
      });
    },
  }],
  resolve: {
    alias: {
      '@mediapipe-wasm': path.join(client, 'node_modules/@mediapipe/tasks-vision/wasm'),
      '@': path.join(client, 'src'),
      '@clippster/shared-types': pkg('shared-types'), '@clippster/api-client': pkg('api-client'),
      '@clippster/cloud-sync-schema': pkg('cloud-sync-schema'), '@clippster/app-tour': pkg('app-tour'),
      ...Object.fromEntries(['vue', 'pinia', 'vue-router'].map((m) => [m, path.join(client, 'node_modules', m)])),
    },
  },
  optimizeDeps: { exclude: ['@mediapipe-wasm'], entries: ['src/editor/components/EditorLayout.vue'] },
  server: { port: 1498, host: '127.0.0.1', hmr: false, watch: null, fs: { strict: false } },
};
