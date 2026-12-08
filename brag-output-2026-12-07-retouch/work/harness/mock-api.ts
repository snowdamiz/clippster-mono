// Film harness only. A fixture backend for the Phoenix API, attached as an axios
// adapter on the app's real `api` instance. It mirrors the shapes returned by
// server/lib/clippster_server_web/controllers/ai_thumbnail_controller.ex and
// ThumbnailSessions.serialize_session/1, but returns STAGED sample images — no
// image model is called.
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";

export const FIXTURE = "/harness-fixtures";
const now = () => new Date().toISOString();

// One fictional creative direction, used for BOTH separately created projects.
export const BRIEF_MESSAGE =
  "Video: “I Climbed Mount Cinder Overnight.” Hook text: 12 HOURS UP. Me small on the ridge at sunrise, crater glowing, text on the right.";

export const PLAN_SUMMARY = {
  description: "Tiny climber on a volcanic ridge at sunrise; glowing crater; room for bold text right",
  hook_text: "12 HOURS UP",
  cta_text: "TO THE CRATER",
  emotion: "awe",
  focal_subject: "climber silhouette on the ridge",
  layout: "subject left, text right",
  color_palette: ["#FF6B2C", "#FFD23F", "#1B1F3B"],
  aspect_ratio: "16:9",
  canvas_width: 1280,
  canvas_height: 720,
  style_notes: "High contrast, heavy stroke on hook text",
};

export const EDITABLE_RECIPE = {
  canvas: { width: 1280, height: 720 },
  plate_asset: { url: `${FIXTURE}/editable-plate.png`, role: "background_plate" },
  text_layers: [
    {
      id: "hook",
      content: "12 HOURS UP",
      font_family: "Montserrat",
      font_weight: "900",
      font_size: 100,
      color: "#FFFFFF",
      text_align: "center",
      stroke: { color: "#14121F", width: 10 },
      shadow: { color: "#000000", blur: 14, offset_x: 4, offset_y: 5 },
      position: { x: 0.665, y: 0.3 },
      scale: 1,
    },
    {
      id: "cta",
      content: "TO THE CRATER",
      font_family: "Montserrat",
      font_weight: "800",
      font_size: 50,
      color: "#FFD23F",
      text_align: "center",
      stroke: { color: "#14121F", width: 6 },
      shadow: { color: "#000000", blur: 8, offset_x: 2, offset_y: 3 },
      position: { x: 0.665, y: 0.47 },
      scale: 1,
    },
  ],
  // Recipe shapes omitted in this fixture (see evidence.md: accent_bar rendered stretched in the editor)
  shapes: [],
};

type Msg = { id: number; role: "user" | "assistant" | "system"; content: string; metadata: any; inserted_at: string };
type Session = Record<string, any> & { id: number; messages: Msg[] };

const sessions = new Map<number, Session>();
const imageProjects = new Map<number, any>();
let nextSession = 311;
let nextMsg = 1;
let nextProject = 58;
export const apiLog: { method: string; url: string; t: number }[] = [];

// Wall-clock processing time is compressed in the film; these keep the real
// loading states visible long enough to capture.
export const timings = { chat: 900, generate: 2600, accept: 500 };

function newSession(name: string, mode: "quick" | "editable"): Session {
  return {
    id: nextSession++,
    name,
    creator_mode: "thumbnail",
    status: "discovery",
    generation_mode: mode,
    media_items: [],
    key_frames: [],
    reference_image_url: null,
    reference_image_meta: null,
    brief_summary: null,
    candidates: [],
    plate_url: null,
    recipe: null,
    composition: null,
    result: null,
    thumbnail_url: null,
    refinement_round: 0,
    refinement_messages_used: 0,
    max_refinement_rounds: 3,
    max_messages_per_round: 6,
    canvas_width: 1280,
    canvas_height: 720,
    youtube_url: null,
    video_title: null,
    transcript: null,
    transcript_backed: false,
    transcript_source: null,
    concepts: [],
    video_summary: null,
    selected_concept_id: null,
    messages: [],
    inserted_at: now(),
    updated_at: now(),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function ok(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { data, status, statusText: "OK", headers: {}, config, request: {} } as AxiosResponse;
}

async function route(method: string, url: string, body: any): Promise<[number, unknown]> {
  let m: RegExpMatchArray | null;

  // ---- AI image creator landing (lists image + thumbnail projects)
  if (method === "get" && url === "/ai/image/sessions") {
    const list = [...sessions.values()].map((s) => ({
      id: s.id,
      name: s.name,
      status: s.status,
      creator_mode: "thumbnail",
      generation_mode: s.generation_mode,
      thumbnail_url: s.thumbnail_url,
      updated_at: s.updated_at,
      inserted_at: s.inserted_at,
    }));
    return [200, { sessions: list }];
  }
  if (method === "get" && url === "/ai/thumbnail/sessions") return [200, { sessions: [] }];

  if (method === "post" && url === "/ai/thumbnail/sessions") {
    const s = newSession(body?.name || "Untitled Thumbnail", body?.generation_mode || "editable");
    sessions.set(s.id, s);
    return [200, clone(s)];
  }

  if ((m = url.match(/^\/ai\/thumbnail\/sessions\/(\d+)(\/.*)?$/))) {
    const s = sessions.get(Number(m[1]));
    if (!s) return [404, { error: "Session not found" }];
    const sub = m[2] || "";
    if (method === "get" && sub === "") return [200, clone(s)];

    if (method === "post" && sub === "/message") {
      s.messages.push({ id: nextMsg++, role: "user", content: String(body.message), metadata: null, inserted_at: now() });
      await sleep(timings.chat);
      const summary = { ...PLAN_SUMMARY, generation_mode: s.generation_mode };
      s.brief_summary = summary;
      s.messages.push({
        id: nextMsg++,
        role: "assistant",
        content:
          s.generation_mode === "quick"
            ? "Plan locked — a finished thumbnail with “12 HOURS UP” baked in. Ready to generate!"
            : "Plan locked — a text-free plate plus a layer recipe for “12 HOURS UP”. Ready to generate!",
        metadata: { ready_to_generate: true, summary },
        inserted_at: now(),
      });
      s.updated_at = now();
      return [200, { session: clone(s), response: { ready_to_generate: true } }];
    }

    if (method === "post" && sub === "/generate") {
      s.status = "generating";
      await sleep(timings.generate);
      const w = 1280, h = 720;
      if (s.generation_mode === "quick") {
        const candidates = [
          { url: `${FIXTURE}/quick-a.png`, width: w, height: h },
          { url: `${FIXTURE}/quick-b.png`, width: w, height: h },
        ];
        Object.assign(s, {
          candidates,
          plate_url: null,
          recipe: null,
          thumbnail_url: candidates[0].url,
          composition: { mode: "quick", canvas: { width: w, height: h, aspect_ratio: "16:9" }, candidates, summary: s.brief_summary, fixture: true },
        });
      } else {
        const recipe = clone(EDITABLE_RECIPE);
        Object.assign(s, {
          candidates: [],
          plate_url: `${FIXTURE}/editable-plate.png`,
          recipe,
          thumbnail_url: `${FIXTURE}/editable-plate.png`,
          composition: { mode: "editable", canvas: { width: w, height: h, aspect_ratio: "16:9" }, plate_url: `${FIXTURE}/editable-plate.png`, recipe, summary: s.brief_summary, fixture: true },
        });
      }
      s.status = "generated";
      s.updated_at = now();
      return [200, clone(s)];
    }

    if (method === "post" && sub === "/accept") {
      await sleep(timings.accept);
      const idx = Number(body?.candidate_index ?? 0);
      const payload =
        s.generation_mode === "quick"
          ? { mode: "quick", image_url: s.candidates[idx]?.url, canvas_width: s.canvas_width, canvas_height: s.canvas_height, summary: s.brief_summary }
          : { mode: "editable", plate_url: s.plate_url, recipe: s.recipe, canvas_width: s.canvas_width, canvas_height: s.canvas_height, summary: s.brief_summary };
      s.status = "completed";
      s.result = payload;
      s.updated_at = now();
      return [200, { session: clone(s), accept: payload }];
    }

    if (method === "put" && sub === "/name") { s.name = body.name; return [200, { ok: true }]; }
    if (method === "put" && sub === "/mode") { s.generation_mode = body.generation_mode; return [200, clone(s)]; }
    if (method === "put" && sub === "/media") { Object.assign(s, body); return [200, clone(s)]; }
  }

  // ---- Image Editor projects (Phoenix image_editor context)
  if (method === "post" && url === "/image-editor/projects") {
    const p = { id: nextProject++, ...body, inserted_at: now(), updated_at: now() };
    imageProjects.set(p.id, p);
    return [200, clone(p)];
  }
  if (method === "get" && url === "/image-editor/projects") {
    return [200, { projects: [...imageProjects.values()].map(({ project_data, ...rest }) => rest) }];
  }
  if ((m = url.match(/^\/image-editor\/projects\/(\d+)$/))) {
    const p = imageProjects.get(Number(m[1]));
    if (!p) return [404, { error: "not found" }];
    if (method === "get") return [200, clone(p)];
    if (method === "put") { Object.assign(p, body, { updated_at: now() }); return [200, clone(p)]; }
  }

  // ---- Ambient app calls
  if (url === "/me/unread-count") return [200, { data: { unread_count: 0 } }];
  if (url.startsWith("/me/conversations")) return [200, { data: [] }];
  if (url.startsWith("/credits/balance")) return [200, { balance: 236, credits: 236 }];
  if (url.startsWith("/feature-flags")) return [200, { flags: { image_editor_enabled: true } }];
  if (url.startsWith("/auth/me") || url.startsWith("/users/me")) return [200, { user: HARNESS_USER }];
  return [200, {}];
}

export const HARNESS_USER = {
  id: 4127,
  username: "raecalder",
  display_name: "Rae Calder",
  account_type: "personal",
  is_admin: false,
  ai_editor_enabled: true,
  has_selected_plan: true,
  subscription: { tier: "pro", status: "active" },
};

export const mockAdapter: AxiosAdapter = async (config) => {
  const method = (config.method || "get").toLowerCase();
  const url = (config.url || "").replace(/^https?:\/\/[^/]+\/api/, "").split("?")[0];
  let body: any = config.data;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { /* raw */ } }
  apiLog.push({ method, url, t: Date.now() });
  const [status, data] = await route(method, url, body);
  if (status >= 400) {
    const err: any = new Error(`Request failed with status code ${status}`);
    err.response = ok(config, data, status);
    err.config = config;
    throw err;
  }
  return ok(config, data, status);
};

(window as any).__harnessApi = { sessions, imageProjects, apiLog, timings };
