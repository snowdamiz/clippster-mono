import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';
const m = (f: string) => path.resolve(__dirname, 'brag/mocks', f);
const MOCKS: Record<string, string> = {
  '@tauri-apps/api/core': m('tauri-core.ts'),
  '@/stores/auth': m('auth.ts'),
  '@/stores/userPreferences': m('userPreferences.ts'),
  '@/stores/clipThumbnails': m('clipThumbnails.ts'),
  '@/composables/useToast': m('useToast.ts'),
  '@/services/schedulingApi': m('schedulingApi.ts'),
  '@/services/campaignApi': m('campaignApi.ts'),
  '@/services/userInstagramApi': m('userInstagramApi.ts'),
  '@/services/socialAccountsApi': m('socialAccountsApi.ts'),
  '@/services/clipperProfileApi': m('clipperProfileApi.ts'),
  '@/services/userTwitterApi': m('userTwitterApi.ts'),
  '@/services/userTiktokApi': m('userTiktokApi.ts'),
  '@/services/userYoutubeApi': m('userYoutubeApi.ts'),
  '@/services/organizationProfilesApi': m('organizationProfilesApi.ts'),
  '@/services/tokend': m('tokend.ts'),
  '@/utils/tokendAccess': m('tokendAccess.ts'),
  '@/services/database/clips': m('db.ts'),
  '@/services/database/clip-build': m('db.ts'),
  '@/services/database/thumbnails': m('db.ts'),
  '@/services/storage': m('db.ts'),
  '@/utils/persistentCache': m('persistentCache.ts'),
};
const ABS: Record<string,string> = Object.fromEntries(Object.entries(MOCKS).filter(([k]) => k.startsWith('@/')).map(([k, v]) => [path.resolve(__dirname, 'src', k.slice(2)), v]));
export default defineConfig({
  root: __dirname,
  plugins: [
    { name: 'brag-mocks', enforce: 'pre', resolveId(id, importer) {
      if (MOCKS[id]) return MOCKS[id];
      let abs: string | null = null;
      if (path.isAbsolute(id)) abs = id;
      else if (id.startsWith('@/')) abs = path.resolve(__dirname, 'src', id.slice(2));
      else if (id.startsWith('.') && importer) abs = path.resolve(path.dirname(importer.split('?')[0]), id);
      if (!abs) return null;
      abs = abs.replace(/\.(ts|js|vue)$/, '');
      return ABS[abs] ?? null;
    } },
    vue(),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: { port: 5199, strictPort: true },
  logLevel: 'warn',
  optimizeDeps: { entries: ['brag/index.html'] },
});
