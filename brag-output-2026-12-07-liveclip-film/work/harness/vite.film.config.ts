/**
 * Film harness: serves the REAL Clippster client source (components, styles,
 * fonts) with a handful of network/DB service modules swapped for fixture
 * mocks (src/film/mocks). Tauri IPC is mocked in src/film/main.ts with
 * @tauri-apps/api/mocks. Nothing here is part of the shipped app.
 */
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';
import { resolve as baseResolve } from './vite.config';

const M = (f: string) => path.resolve(__dirname, 'src/film/mocks', f);
const MOCKS: Record<string, string> = {
  '@/services/schedulingApi': M('schedulingApi.ts'),
  '@/services/campaignApi': M('campaignApi.ts'),
  '@/services/userInstagramApi': M('userInstagramApi.ts'),
  '@/services/socialAccountsApi': M('socialAccountsApi.ts'),
  '@/services/clipperProfileApi': M('clipperProfileApi.ts'),
  '@/services/userTwitterApi': M('userTwitterApi.ts'),
  '@/services/userTiktokApi': M('userTiktokApi.ts'),
  '@/services/userYoutubeApi': M('userYoutubeApi.ts'),
  '@/services/organizationProfilesApi': M('organizationProfilesApi.ts'),
  '@/services/tokend': M('tokend.ts'),
  '@/services/database/clips': M('clips.ts'),
  '@/services/database/clip-build': M('clipBuild.ts'),
  '@/services/database/thumbnails': M('thumbnails.ts'),
  '@/services/storage': M('storage.ts'),
  '@/services/poiRuntime': M('poiRuntime.ts'),
  '@/stores/auth': M('auth.ts'),
};

function fixtureMocks(): Plugin {
  return {
    name: 'film-fixture-mocks',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (source.endsWith('?real')) {
        const bare = source.slice(0, -5);
        const r = await this.resolve(bare.replace(/^@\//, path.resolve(__dirname, 'src') + '/'), importer, { ...opts, skipSelf: true });
        return r ? r.id + '?real' : null;
      }
      if (importer && importer.includes('/src/film/mocks/')) return null;
      const key = source.replace(/\.(ts|js)$/, '');
      if (MOCKS[key]) return MOCKS[key];
      // relative imports of the same modules from inside services/
      if (importer && (source.startsWith('.') || source.startsWith(path.resolve(__dirname, 'src')))) {
        const abs = (source.startsWith('.') ? path.resolve(path.dirname(importer), source) : source).replace(/\.(ts|js)$/, '');
        const rel = '@/' + path.relative(path.resolve(__dirname, 'src'), abs).split(path.sep).join('/');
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
