/**
 * AUDIT TRIAL HARNESS (workspace-only). Builds the REAL AgentTools over a REAL Hyperframes workspace
 * (through the staging bridge) so tool calls authored by the emulated model hit the production code:
 * validateDocument, compileDocument, the sidecar's lint/check/snapshot and render.
 */
import { AgentTools } from '@/ai-video/agent/tools';
import { finalAgentDocument } from '@/ai-video/agent/finalDocument';
import { HyperframesWorkspace } from '@/ai-video/runtime/workspace';
import { linkProjectMedia, readCompositionFiles, writeCompiledDocument, exportFiles } from '@/ai-video/runtime/project';
import { invoke } from '@tauri-apps/api/core';
import type { MediaItem, SourceSegment, ToolCall } from '@/ai-video/types';

interface TrialConfig {
  sessionId: number;
  media: Array<{ id: string; path: string; name: string }>;
  labels: Record<string, Array<Partial<SourceSegment> & { start: number; end: number }>>;
  snapshotDir: string;
}

let tools: AgentTools | null = null;
let ws: HyperframesWorkspace | null = null;
let media: MediaItem[] = [];
let context: Awaited<ReturnType<typeof linkProjectMedia>> | null = null;

async function setup(config: TrialConfig) {
  media = [];
  for (const item of config.media) {
    const inspected = await invoke<Omit<MediaItem, 'id' | 'name' | 'path'>>('inspect_ai_media', { path: item.path });
    media.push({ id: item.id, name: item.name, path: item.path, ...inspected });
  }
  ws = await HyperframesWorkspace.open(config.sessionId);
  for (const path of (await ws.listFiles()).filter((p) => p.startsWith('compositions/'))) await ws.deleteFile(path);
  context = await linkProjectMedia(ws, media);
  const sourceSegments: Record<string, SourceSegment[]> = {};
  for (const item of media) {
    sourceSegments[item.id] = (config.labels[item.id] ?? []).map((seg, index) => ({
      index, motion: 0.5, brightness: 0.4, saturation: 0.6, quality: 'good', ...seg,
    })) as SourceSegment[];
  }
  tools = new AgentTools(
    {
      workspace: ws,
      compileContext: context,
      media,
      sourceSegments,
      speechSegments: {},
      maxSeconds: 3600,
      exampleKeyframes: [],
      snapshotDir: config.snapshotDir,
      encodeImage: (path) => invoke<string>('encode_image_for_ai', { path, maxDimension: 768 }),
    },
    null
  );
  return { media, sources: sourceSegments };
}

async function run(calls: ToolCall[]) {
  if (!tools) throw new Error('setup first');
  const results = await tools.run(calls);
  return { results, progress: { ...tools.progress } };
}

/** What runAgent does after the last turn: validate against exported files, compile the root. */
async function finalize() {
  if (!tools?.document || !ws || !context) throw new Error('no document');
  const files = await readCompositionFiles(ws);
  const document = finalAgentDocument(tools.document, files, media, 3600, 0);
  await writeCompiledDocument(ws, document, context);
  return { document, files, exportFiles: Object.keys(exportFiles(files, document, context)) };
}

async function render(outputPath: string) {
  if (!tools?.document || !ws || !context) throw new Error('no document');
  const files = await readCompositionFiles(ws);
  return ws.render(outputPath, { fps: tools.document.format.fps, files: exportFiles(files, tools.document, context) });
}

(window as any).__trial = { setup, run, finalize, render, ready: true };
