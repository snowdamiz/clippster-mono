import type { Storyboard } from '../director/production';
import { invoke } from '@tauri-apps/api/core';
import { hyperframesRequest, type RequestOptions } from './hyperframesClient';

export interface BeatGrid {
  bpm: number | null;
  bpmConfidence: 'high' | 'low' | 'uncertain';
  beats: Array<{ time: number; strength: number }>;
}

export interface CheckFinding {
  code: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  selector?: string;
  sourceFile?: string;
  time?: number;
  fixHint?: string;
}

interface CheckSection {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  findings: CheckFinding[];
}

export interface CheckReport {
  ok: boolean;
  /** True when lint errors stopped Hyperframes before its browser checks (runtime, layout, contrast). */
  browserSkipped?: boolean;
  lint: CheckSection;
  runtime: CheckSection;
  layout: CheckSection;
  contrast: CheckSection;
}

export type LintReport = CheckSection;

/** One small sampled frame: mean and spread of luma (0–255) and a 16×9 luma thumbnail. */
export interface FrameScanSample {
  time: number;
  mean: number;
  std: number;
  thumb: number[];
}

interface RenderResult {
  outputPath: string;
  bytes: number;
  duration: number | null;
  warnings: string[];
  audioCopied: boolean;
}

type RenderOptions = RequestOptions & { fps?: number; crf?: number; sourceAudio?: string; files?: Record<string, string>; review?: {width:number;height:number;duration:number;voice:boolean} };

/** Renderer operations shared by the desktop and web AI edit workers. */
export interface VideoWorkspace {
  readonly projectDir: string;
  readonly gsapSrc: string;
  readonly fonts: string[];
  linkMedia(items: Array<{ id: string; path: string }>): Promise<{ linked: Array<{ id: string; src: string }> }>;
  writeFile(path: string, content: string): Promise<{ path: string; bytes: number }>;
  readFile(path: string): Promise<string>;
  deleteFile(path: string): Promise<unknown>;
  listFiles(): Promise<string[]>;
  check(options?: RequestOptions): Promise<CheckReport>;
  snapshot(times: number[], outDir: string, against?: string, options?: RequestOptions): Promise<{ outDir: string; files: string[] }>;
  render(outputPath: string, options?: RenderOptions): Promise<RenderResult>;
  /** Synthesize a composed score to `generated/<name>.wav` in the project. */
  composeMusic?(score: unknown, name: string, options?: RequestOptions): Promise<{ path: string; seconds: number; gridSeconds: number }>;
  /** Sample small frames at the given times to catch washed-out, blank or frozen stretches. */
  scanFrames?(times: number[], format: { width: number; height: number }, options?: RequestOptions): Promise<{ samples: FrameScanSample[] }>;
}

/** Typed access to one session's Hyperframes project directory through the sidecar. */
export class HyperframesWorkspace implements VideoWorkspace {
  private constructor(
    readonly projectDir: string,
    readonly gsapSrc: string,
    /** Project-relative font files (`assets/fonts/Family-Weight.ttf`), declared by the compiler. */
    readonly fonts: string[]
  ) {}

  async ensureVoice(board?:Storyboard){
    if(board?.cues.length){
      await hyperframesRequest('ensureNarration',{projectDir:this.projectDir,settings:board.settings,cues:board.cues});
    }
  }

  static async open(sessionId: number): Promise<HyperframesWorkspace> {
    const projectDir = await invoke<string>('hyperframes_workspace_dir', { sessionId });
    const { gsapSrc, fonts } = await hyperframesRequest<{ gsapSrc: string; fonts: string[] }>(
      'initWorkspace',
      { projectDir }
    );
    return new HyperframesWorkspace(projectDir, gsapSrc, fonts);
  }

  linkMedia(items: Array<{ id: string; path: string }>) {
    return hyperframesRequest<{ linked: Array<{ id: string; src: string }> }>('linkMedia', {
      projectDir: this.projectDir,
      items,
    });
  }

  writeFile(path: string, content: string) {
    return hyperframesRequest<{ path: string; bytes: number }>('writeFile', {
      projectDir: this.projectDir,
      path,
      content,
    });
  }

  async readFile(path: string): Promise<string> {
    return (
      await hyperframesRequest<{ content: string }>('readFile', {
        projectDir: this.projectDir,
        path,
      })
    ).content;
  }

  deleteFile(path: string) {
    return hyperframesRequest('deleteFile', { projectDir: this.projectDir, path });
  }

  async listFiles(): Promise<string[]> {
    return (
      await hyperframesRequest<{ files: string[] }>('listFiles', { projectDir: this.projectDir })
    ).files;
  }

  async serve(): Promise<string> {
    return (await hyperframesRequest<{ url: string }>('serve', { projectDir: this.projectDir }))
      .url;
  }

  lint(options?: RequestOptions) {
    return hyperframesRequest<LintReport>('lint', { projectDir: this.projectDir }, options);
  }

  check(options?: RequestOptions) {
    return hyperframesRequest<CheckReport>(
      'check',
      { projectDir: this.projectDir, samples: 9 },
      options
    );
  }

  composeMusic(score: unknown, name: string, options?: RequestOptions) {
    return hyperframesRequest<{ path: string; seconds: number; gridSeconds: number }>(
      'composeMusic',
      { projectDir: this.projectDir, score, name },
      options
    );
  }

  scanFrames(times: number[], format: { width: number; height: number }, options?: RequestOptions) {
    return hyperframesRequest<{ samples: FrameScanSample[] }>(
      'scanFrames',
      { projectDir: this.projectDir, times, width: format.width, height: format.height },
      options
    );
  }

  /** Stills at exact times; with `against`, also the reference frame at each time and a pair sheet. */
  snapshot(times: number[], outDir: string, against?: string, options?: RequestOptions) {
    return hyperframesRequest<{ outDir: string; files: string[] }>(
      'snapshot',
      { projectDir: this.projectDir, times, outDir, against },
      options
    );
  }

  render(
    outputPath: string,
    options: RenderOptions = {}
  ) {
    const { fps, crf, files, review, sourceAudio, ...request } = options;
    return hyperframesRequest<RenderResult>('render', { projectDir: this.projectDir, outputPath, fps, crf, files, review, sourceAudio }, request);
  }
}

/** Beat grid for any audio or video file. */
export function detectBeats(
  audioPath: string,
  options: RequestOptions & { start?: number; duration?: number } = {}
) {
  const { start, duration, ...request } = options;
  return hyperframesRequest<BeatGrid>('beats', { audioPath, start, duration }, request);
}

export type ScreenEvent =
  | { type: 'click'; time: number; x: number; y: number; response: string }
  | { type: 'typing' | 'scroll'; start: number; end: number; box: ScreenBox }
  | { type: 'screen' | 'change'; time: number; box: ScreenBox }
  | { type: 'idle'; start: number; end: number };
export interface ScreenBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What happens in a screen recording, from its pixels. Coordinates are 0–1 fractions of the frame. */
export interface ScreenActivity {
  screen: boolean;
  stillShare: number;
  fps: number;
  start: number;
  duration: number;
  events: ScreenEvent[];
  cursor: Array<{ time: number; x: number; y: number }>;
  counts: Partial<Record<ScreenEvent['type'], number>>;
}

/** Clicks, typing, scrolls and screen changes in a recording (any video; check `screen`). */
export function analyzeScreen(path: string, options: RequestOptions = {}) {
  return hyperframesRequest<ScreenActivity>('screenActivity', { path }, options);
}

/** Download the headless browser used for checks and rendering, if it isn't cached yet. */
export function ensureRenderBrowser(options?: RequestOptions) {
  return hyperframesRequest<{ path: string }>('ensureBrowser', {}, options);
}
