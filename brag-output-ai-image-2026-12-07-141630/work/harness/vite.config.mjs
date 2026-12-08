import { defineConfig } from 'vite';
import vue from '/home/claude/brag/src/client/node_modules/@vitejs/plugin-vue/dist/index.mjs';
import path from 'path';

const C = '/home/claude/brag/src/client';
const F = '/home/claude/brag/harness/fixtures';

// Harness-only aliases. Production code is imported untouched from client/src;
// only network/OS/router boundaries are swapped for fixtures.
export default defineConfig({
  root: '/home/claude/brag/harness',
  publicDir: path.join(C, 'public'),
  plugins: [vue()],
  css: { postcss: C },
  resolve: {
    alias: [
      { find: /^@\/services\/aiImageApi$/, replacement: path.join(F, 'aiImageApi.ts') },
      { find: /^@\/services\/aiThumbnailApi$/, replacement: path.join(F, 'aiThumbnailApi.ts') },
      { find: /^@\/utils\/aiImageExport$/, replacement: path.join(F, 'aiImageExport.ts') },
      { find: /^@\/composables\/useToast$/, replacement: path.join(F, 'useToast.ts') },
      { find: /^@\/stores\/userPreferences$/, replacement: path.join(F, 'userPreferences.ts') },
      { find: /^vue-router$/, replacement: path.join(F, 'vue-router.ts') },
      { find: /^@\//, replacement: path.join(C, 'src') + '/' },
      { find: /^@fontsource-variable\/inter$/, replacement: path.join(C, 'node_modules/@fontsource-variable/inter/index.css') },
    ],
  },
  server: { port: 5199, strictPort: true, fs: { allow: ['/home/claude/brag'] } },
});
