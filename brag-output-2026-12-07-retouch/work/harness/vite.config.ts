// Film harness only — NOT part of the product. Serves the real Clippster client
// source from ../src with a fixture backend and a Tauri IPC shim.
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";
import fs from "fs";

const root = path.resolve(__dirname, "..");
const VFS = path.resolve(__dirname, "../../vfs"); // fake device disk for the shim

function b64urlDecode(s: string) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Buffer.from(s, "base64").toString("utf8");
}

function vfsPath(p: string) {
  const clean = p.replace(/^[A-Za-z]:/, "").replace(/\\/g, "/");
  return path.join(VFS, clean);
}

function harnessServer() {
  return {
    name: "harness-server",
    configureServer(server: any) {
      fs.mkdirSync(VFS, { recursive: true });
      server.middlewares.use((req: any, res: any, next: any) => {
        const url: string = req.url || "";
        // Stand-in for the Rust local video/file server (GET/HEAD /video/<b64path>)
        if (url.startsWith("/video/")) {
          const p = vfsPath(b64urlDecode(url.slice(7).split("?")[0]));
          if (!fs.existsSync(p)) { res.statusCode = 404; return res.end(); }
          const buf = fs.readFileSync(p);
          const ext = path.extname(p).slice(1).toLowerCase();
          const mime = ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" } as any)[ext] || "application/octet-stream";
          res.setHeader("Content-Type", mime);
          res.setHeader("Content-Length", String(buf.length));
          if (req.method === "HEAD") return res.end();
          return res.end(buf);
        }
        if (url.startsWith("/__vfs/")) {
          const u = new URL(url, "http://x");
          const p = vfsPath(u.searchParams.get("path") || "");
          if (url.startsWith("/__vfs/write") && req.method === "POST") {
            const chunks: Buffer[] = [];
            req.on("data", (c: Buffer) => chunks.push(c));
            req.on("end", () => {
              fs.mkdirSync(path.dirname(p), { recursive: true });
              fs.writeFileSync(p, Buffer.concat(chunks));
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ ok: true, bytes: Buffer.concat(chunks).length }));
            });
            return;
          }
          if (url.startsWith("/__vfs/read")) {
            if (!fs.existsSync(p)) { res.statusCode = 404; return res.end(); }
            return res.end(fs.readFileSync(p));
          }
          if (url.startsWith("/__vfs/exists")) {
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify(fs.existsSync(p)));
          }
          if (url.startsWith("/__vfs/mkdir")) {
            fs.mkdirSync(p, { recursive: true });
            return res.end("null");
          }
        }
        if (url.startsWith("/__log") && req.method === "POST") {
          const chunks: Buffer[] = [];
          req.on("data", (c: Buffer) => chunks.push(c));
          req.on("end", () => {
            fs.appendFileSync(path.join(VFS, "harness-log.jsonl"), Buffer.concat(chunks).toString() + "\n");
            res.end("ok");
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  root: __dirname,
  publicDir: path.resolve(root, "public"),
  plugins: [vue(), harnessServer()],
  resolve: {
    alias: {
      "@clippster/shared-types": path.resolve(root, "../packages/shared-types/src/index.ts"),
      "@clippster/api-client": path.resolve(root, "../packages/api-client/src/index.ts"),
      "@clippster/cloud-sync-schema": path.resolve(root, "../packages/cloud-sync-schema/src/index.ts"),
      "@clippster/app-tour": path.resolve(root, "../packages/app-tour/src/index.ts"),
      "@mediapipe-wasm": path.resolve(root, "node_modules/@mediapipe/tasks-vision/wasm"),
      "@": path.resolve(root, "src"),
    },
  },
  optimizeDeps: { exclude: ["@mediapipe-wasm"] },
  server: { port: 5199, strictPort: true, fs: { allow: [path.resolve(root, "..")] } },
});
