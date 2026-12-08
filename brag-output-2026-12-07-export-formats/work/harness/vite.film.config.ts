/**
 * Film harness: serves the REAL Clippster client source (components, styles,
 * fonts) with a few runtime modules swapped for fixture mocks (src/film/mocks).
 * Tauri IPC is mocked in src/film/main.ts. Nothing here is part of the app.
 */
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';
import { resolve as baseResolve } from './vite.config';

const M = (f: string) => path.resolve(__dirname, 'src/film/mocks', f);
const MOCKS: Record<string, string> = {
  '@/services/database/thumbnails': M('thumbnails.ts'),
  '@/services/storage': M('storage.ts'),
  '@/services/poiRuntime': M('poiRuntime.ts'),
  '@/stores/auth': M('auth.ts'),
  // The AI video player is an iframe runtime for Hyperframes compositions; the
  // harness plays the fixture master file in its place (disclosed in evidence).
  '@/ai-video/components/HyperframesPlayer.vue': M('FixturePlayer.vue'),
};

function fixtureMocks(): Plugin {
  const SRC = path.resolve(__dirname, 'src');
  return {
    name: 'film-fixture-mocks',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (source.endsWith('?real')) {
        const bare = source.slice(0, -5);
        const r = await this.resolve(bare.replace(/^@\//, SRC + '/'), importer, { ...opts, skipSelf: true });
        return r ? r.id + '?real' : null;
      }
      if (importer && importer.includes('/src/film/mocks/')) return null;
      const key = source.replace(/\.(ts|js)$/, '');
      if (MOCKS[key]) return MOCKS[key];
      if (importer && (source.startsWith('.') || source.startsWith(SRC))) {
        const abs = (source.startsWith('.') ? path.resolve(path.dirname(importer.split('?')[0]), source) : source).replace(/\.(ts|js)$/, '');
        const rel = '@/' + path.relative(SRC, abs).split(path.sep).join('/');
        if (MOCKS[rel]) return MOCKS[rel];
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [fixtureMocks(), vue()],
  resolve: baseResolve,
  server: { port: 5199, strictPort: true, host: '127.0.0.1' },
  optimizeDeps: { exclude: ['@mediapipe-wasm'] },
});
