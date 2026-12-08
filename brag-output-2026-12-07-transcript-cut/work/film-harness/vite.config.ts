import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";
import { resolve } from "../vite.config";
export default defineConfig({
	root: path.resolve(__dirname),
	publicDir: path.resolve(__dirname, "../public"),
	plugins: [vue()],
	resolve,
	css: { postcss: path.resolve(__dirname, "..") },
	server: { port: 5199, strictPort: true, fs: { allow: [path.resolve(__dirname, "../..")] } },
	build: { target: "esnext" },
	esbuild: { target: "esnext" },
	optimizeDeps: { esbuildOptions: { target: "esnext" }, exclude: ["@mediapipe-wasm"] },
});
