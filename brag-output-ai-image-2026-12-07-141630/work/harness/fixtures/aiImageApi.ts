/**
 * FIXTURE replacement for client/src/services/aiImageApi.ts (aliased in the harness only).
 * Same exported function names and response shapes as the real service, but no network:
 * each call returns a promise that the film timeline resolves at a scripted time.
 * Sample images are hand-built SVG renders, NOT image-model output.
 */
import type { AIImageSession, AIImageSessionSummary } from '../../src/client/src/services/aiImageApi';

type Pending = { name: string; resolve: (v: any) => void };
const pending: Pending[] = [];
const log: string[] = [];
(window as any).__apiLog = log;

function hold<T>(name: string): Promise<T> {
  log.push(name);
  return new Promise<T>((resolve) => pending.push({ name, resolve }));
}

/** Timeline calls this to answer the oldest pending request with the given name. */
(window as any).__resolveApi = (name: string, value: any) => {
  const i = pending.findIndex((p) => p.name === name);
  if (i < 0) throw new Error(`no pending api call ${name}; log=${log.join(',')}`);
  const [p] = pending.splice(i, 1);
  p.resolve(typeof value === 'function' ? value() : value);
};
(window as any).__pendingApi = () => pending.map((p) => p.name);

const IMG = '/brag-fixtures';
const at = (hhmm: string) => `2026-12-04T${hhmm}:00-08:00`;

// ---- Fixture "server" state (mirrors what the Elixir controller would serialize) ----
export const server: { session: AIImageSession } = {
  session: {
    id: 1,
    name: 'Emberfox — Friday stream promo',
    status: 'discovery',
    creator_mode: 'image',
    candidates: [],
    thumbnail_url: null,
    composition: null,
    brief_summary: null,
    canvas_width: 1024,
    canvas_height: 1024,
    messages: [],
    inserted_at: at('19:58'),
    updated_at: at('19:58'),
  },
};
(window as any).__server = server;

const clone = () => JSON.parse(JSON.stringify(server.session)) as AIImageSession;

export const FIX = {
  brief:
    'Stream promo: a geometric fox in a gaming headset over night-sky mountains. Text: "FRIDAY SPEEDRUNS" + "LIVE 8 PM". 16:9.',
  reply:
    'Love it. 16:9 event banner: low-poly fox with a teal headset over moonlit mountains, bold "FRIDAY SPEEDRUNS" title and a red "LIVE 8 PM" tag. Ready to create.',
  revision: 'Make the background a warm sunset — coral and gold. Keep the fox and text exactly the same.',
  reviseReply:
    'Changing only the sky and mountains to a coral-and-gold sunset. Fox, headset, layout and text stay exactly as they are.',
  expanded:
    'Artifact / intended use: 16:9 stream promo banner.\nBackground / scene: night sky, stars, crescent moon, layered mountains.\nSubject: low-poly geometric fox wearing a teal gaming headset.\nImportant details: "FRIDAY" small caps, "SPEEDRUNS" bold italic, red "LIVE 8 PM" pill.\nConstraints: no watermark, no extra text.',
  editPrompt:
    'Change only the background: warm sunset sky in coral and gold, setting sun, plum mountains. Keep the fox, headset, layout, colors of the fox and all text exactly the same.',
};

export const steps = {
  /** after sendImageMessage (discovery) */
  discoveryReply() {
    const s = server.session;
    s.messages.push(
      { id: 101, role: 'user', content: FIX.brief, metadata: null, inserted_at: at('20:01') } as any,
      {
        id: 102,
        role: 'assistant',
        content: FIX.reply,
        metadata: { ready_to_generate: true, expanded_prompt: FIX.expanded, aspect_ratio: '16:9' },
        inserted_at: at('20:01'),
      } as any
    );
    s.brief_summary = { generation_prompt: FIX.expanded, aspect_ratio: '16:9' };
    return { session: clone(), response: { message: FIX.reply, ready_to_generate: true } };
  },
  prepared() {
    return { session: clone(), prompt: FIX.expanded, aspect_ratio: '16:9' };
  },
  generated() {
    const s = server.session;
    s.status = 'generated';
    s.canvas_width = 1536;
    s.canvas_height = 864;
    s.candidates = ['a', 'b', 'c'].map((l, i) => ({
      id: `cand_${i}`,
      url: `${IMG}/sample-night-${l}.png`,
      width: 1536,
      height: 864,
      selected: i === 0,
    })) as any;
    s.thumbnail_url = s.candidates[0].url;
    return clone();
  },
  reviseReply() {
    const s = server.session;
    s.messages.push(
      { id: 103, role: 'user', content: FIX.revision, metadata: null, inserted_at: at('20:04') } as any,
      {
        id: 104,
        role: 'assistant',
        content: FIX.reviseReply,
        metadata: { ready_to_edit: true, edit_prompt: FIX.editPrompt, aspect_ratio: '16:9' },
        inserted_at: at('20:04'),
      } as any
    );
    return { session: clone(), response: { message: FIX.reviseReply, ready_to_edit: true } };
  },
  preparedRevision() {
    server.session.brief_summary = { ...(server.session.brief_summary || {}), edit_prompt: FIX.editPrompt };
    return { session: clone(), prompt: FIX.editPrompt, aspect_ratio: '16:9' };
  },
  revised() {
    // Mirrors ImageComposer.edit/4: new candidate prepended + selected, older ones unselected.
    const s = server.session;
    const rev = { id: 'rev_1', url: `${IMG}/sample-sunset-a.png`, width: 1536, height: 864, selected: true, edit: 'revision' };
    s.candidates = [rev, ...s.candidates.map((c: any) => ({ ...c, selected: false }))] as any;
    s.thumbnail_url = rev.url;
    s.status = 'generated';
    return clone();
  },
};
(window as any).__steps = steps;

// ---- Same API surface as the real service ----
export async function listImageSessions(): Promise<AIImageSessionSummary[]> {
  return [];
}
export async function createImageSession(name?: string): Promise<AIImageSession> {
  log.push('createImageSession');
  if (name) server.session.name = name;
  return hold('createImageSession');
}
export async function getImageSession(_id: number): Promise<AIImageSession> {
  log.push('getImageSession');
  return clone();
}
export async function deleteImageSession(_id: number): Promise<void> {}
export async function renameImageSession(_id: number, _name: string): Promise<void> {}
export function sendImageMessage(_id: number, message: string) {
  log.push('msg:' + message.slice(0, 20));
  return hold<{ session: AIImageSession; response: Record<string, unknown> }>('sendImageMessage');
}
export function prepareImagePrompt(_id: number) {
  return hold<{ session: AIImageSession; prompt: string; aspect_ratio: string }>('prepareImagePrompt');
}
export function generateImage(_id: number) {
  return hold<AIImageSession>('generateImage');
}
export function prepareImageRevision(_id: number) {
  return hold<{ session: AIImageSession; prompt: string; aspect_ratio: string }>('prepareImageRevision');
}
export function reviseImage(_id: number) {
  return hold<AIImageSession>('reviseImage');
}
export function selectImageCandidate(_id: number, _i: number) {
  return hold<AIImageSession>('selectImageCandidate');
}
export type { AIImageSession, AIImageSessionSummary };
