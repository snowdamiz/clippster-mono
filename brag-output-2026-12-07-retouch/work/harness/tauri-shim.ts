// Film harness only. Stands in for the Tauri runtime so the real Vue client can run
// in a headless browser: plugin-sql is backed by sql.js running the app's own
// SQLite migrations, plugin-fs writes to a fake disk served by the harness Vite server.
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export const APP_DATA = "C:/Users/creator/AppData/Roaming/app.clippster";
export const DESKTOP = "C:/Users/creator/Desktop";

const migrations = import.meta.glob("../src-tauri/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

let dbPromise: Promise<any> | null = null;
export const migrationReport: { file: string; ok: boolean; error?: string }[] = [];

async function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await initSqlJs({ locateFile: () => wasmUrl });
      const db = new SQL.Database();
      const files = Object.keys(migrations)
        .filter((f) => /\/\d+_[^/]+\.sql$/.test(f))
        .sort((a, b) => parseInt(a.split("/").pop()!) - parseInt(b.split("/").pop()!));
      for (const f of files) {
        try {
          db.exec(migrations[f]);
          migrationReport.push({ file: f.split("/").pop()!, ok: true });
        } catch (e) {
          // Apply statement by statement so one benign failure doesn't skip a whole file
          let firstErr = String(e);
          for (const stmt of migrations[f].split(/;\s*\n/)) {
            if (!stmt.trim()) continue;
            try { db.exec(stmt); } catch { /* keep going */ }
          }
          migrationReport.push({ file: f.split("/").pop()!, ok: false, error: firstErr });
        }
      }
      return db;
    })();
  }
  return dbPromise;
}

function normParams(query: string) {
  return query.replace(/\$(\d+)/g, "?$1");
}
function normValues(values: unknown[] = []) {
  return values.map((v) => {
    if (v === undefined) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v !== null && typeof v === "object" && !(v instanceof Uint8Array)) return JSON.stringify(v);
    return v as any;
  });
}

function winPath(p: string) {
  return p;
}

async function vfsWrite(path: string, bytes: Uint8Array | ArrayBuffer | number[]) {
  const body = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes as any);
  await fetch(`/__vfs/write?path=${encodeURIComponent(path)}`, { method: "POST", body });
}
async function vfsRead(path: string): Promise<Uint8Array> {
  const r = await fetch(`/__vfs/read?path=${encodeURIComponent(path)}`);
  if (!r.ok) throw new Error(`No such file: ${path}`);
  return new Uint8Array(await r.arrayBuffer());
}

export const ipcLog: { cmd: string; t: number; detail?: unknown }[] = [];
let callbackId = 1;
const callbacks = new Map<number, Function>();

function b64url(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const savedDialogPaths: string[] = [];

async function handle(cmd: string, args: any, options: any): Promise<unknown> {
  switch (cmd) {
    case "plugin:sql|load":
      await getDb();
      return args?.db ?? "sqlite:clippster.db";
    case "plugin:sql|close":
      return true;
    case "plugin:sql|execute": {
      const db = await getDb();
      db.run(normParams(args.query), normValues(args.values));
      const changes = db.getRowsModified();
      const last = db.exec("SELECT last_insert_rowid() AS id")[0]?.values?.[0]?.[0] ?? 0;
      return [changes, last];
    }
    case "plugin:sql|select": {
      const db = await getDb();
      const stmt = db.prepare(normParams(args.query));
      stmt.bind(normValues(args.values));
      const rows: any[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      stmt.free();
      return rows;
    }
    case "plugin:fs|write_file": {
      const path = decodeURIComponent(options?.headers?.path ?? "");
      await vfsWrite(path, args as Uint8Array);
      ipcLog.push({ cmd, t: Date.now(), detail: { path, bytes: (args as Uint8Array).byteLength } });
      return null;
    }
    case "plugin:fs|write_text_file": {
      const path = decodeURIComponent(options?.headers?.path ?? "");
      await vfsWrite(path, args as Uint8Array);
      return null;
    }
    case "plugin:fs|exists": {
      const r = await fetch(`/__vfs/exists?path=${encodeURIComponent(args.path)}`);
      return r.json();
    }
    case "plugin:fs|mkdir":
      await fetch(`/__vfs/mkdir?path=${encodeURIComponent(args.path)}`);
      return null;
    case "plugin:fs|read_file":
      return Array.from(await vfsRead(args.path));
    case "plugin:fs|read_text_file":
      return Array.from(await vfsRead(args.path));
    case "plugin:fs|remove":
      return null;
    case "plugin:dialog|save": {
      const name = args?.options?.defaultPath || "export.png";
      const p = `${DESKTOP}/${name}`;
      savedDialogPaths.push(p);
      return p;
    }
    case "plugin:dialog|open": {
      // Harness: the capture script queues the file the "user" picks in the OS dialog.
      const q = (window as any).__harnessNextOpen as string[] | undefined;
      const next = q && q.length ? q.shift()! : null;
      ipcLog.push({ cmd, t: Date.now(), detail: { picked: next } });
      return next;
    }
    case "get_app_data_dir":
      return APP_DATA;
    case "get_platform":
      return "windows";
    case "get_video_server_port":
      return Number(location.port);
    case "save_editor_media_file": {
      const p = `${APP_DATA}/editor-media/${args.projectId}/${args.fileName}`;
      await vfsWrite(p, new Uint8Array(args.bytes));
      return p;
    }
    case "copy_file_to_project_media": {
      const p = `${APP_DATA}/editor-media/${args.projectId}/${args.fileName}`;
      await vfsWrite(p, await vfsRead(args.sourcePath));
      return p;
    }
    case "read_file_as_data_url": {
      const bytes = await vfsRead(args.filePath);
      const ext = String(args.filePath).split(".").pop()?.toLowerCase();
      const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return `data:${mime};base64,${btoa(bin)}`;
    }
    case "plugin:event|listen":
      return args?.handler ?? callbackId++;
    case "plugin:event|unlisten":
    case "plugin:event|emit":
    case "plugin:event|emit_to":
      return null;
    default:
      if (cmd.startsWith("plugin:window|") || cmd.startsWith("plugin:webview|")) return null;
      if (cmd.startsWith("plugin:global-shortcut|")) return null;
      if (cmd.startsWith("plugin:app|")) return cmd.endsWith("version") ? "1.0.0" : null;
      if (cmd.startsWith("plugin:os|")) return cmd.endsWith("platform") ? "windows" : null;
      if (cmd.startsWith("plugin:path|")) return APP_DATA;
      ipcLog.push({ cmd, t: Date.now(), detail: "unhandled → null" });
      return null;
  }
}

export function installTauriShim() {
  const w = window as any;
  w.__TAURI_INTERNALS__ = {
    metadata: {
      currentWindow: { label: "main" },
      currentWebview: { windowLabel: "main", label: "main" },
    },
    plugins: {},
    transformCallback(cb: Function, once = false) {
      const id = callbackId++;
      callbacks.set(id, (...a: unknown[]) => { if (once) callbacks.delete(id); return cb(...a); });
      w[`_${id}`] = callbacks.get(id);
      return id;
    },
    unregisterCallback(id: number) { callbacks.delete(id); },
    runCallback(id: number, data: unknown) { callbacks.get(id)?.(data); },
    callbacks,
    async invoke(cmd: string, args: any = {}, options?: any) {
      try {
        return await handle(cmd, args, options);
      } catch (e) {
        ipcLog.push({ cmd, t: Date.now(), detail: `error: ${String(e)}` });
        throw e;
      }
    },
    convertFileSrc(filePath: string) {
      return `/video/${b64url(filePath)}`;
    },
  };
  w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  w.__harness = { ipcLog, migrationReport, savedDialogPaths, getDb };
}

export { vfsWrite, winPath };
