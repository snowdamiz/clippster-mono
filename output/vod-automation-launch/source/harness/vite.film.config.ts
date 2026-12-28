import { defineConfig } from 'vite'; import vue from '@vitejs/plugin-vue'; import path from 'path'; import { resolve } from './vite.config';
const auth = path.resolve(__dirname, 'film/mocks/auth.ts');
export default defineConfig({ plugins: [{ name: 'auth', enforce: 'pre', resolveId(s: string) { return /(^@\/|\/)stores\/auth(\.js)?$/.test(s) ? auth : null; } }, vue()], resolve,
  server: { port: 5199, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { exclude: ['@mediapipe-wasm'], entries: ['film.html'] } });
