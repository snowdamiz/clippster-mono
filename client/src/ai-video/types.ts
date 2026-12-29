/** Shared types for the AI video editor. Field names match the server JSON and the agent prompt. */
import type { SupportedTargetAspectRatio } from '@/lib/creatorClipBuildDefaults';

export type MediaKind = 'video' | 'photo' | 'audio';

export interface MediaItem {
  id: string;
  name: string;
  kind: MediaKind;
  /** Absolute local path. Stripped by the server before anything reaches the model. */
  path: string;
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  contentHash: string;
  /** Music the AI composed for this project (not one of the user's files). */
  generated?: boolean;
}

// -- Measurement (Tauri `measure_video`) ------------------------------------------

export type MeasuredTransition = 'start' | 'cut' | 'flash' | 'dissolve' | 'dip' | 'continuous';

export interface MeasuredShot {
  index: number;
  start: number;
  end: number;
  duration: number;
  transitionIn: MeasuredTransition;
  motion: number;
  motionPeak: number;
  brightness: number;
  saturation: number;
  averageColor: string;
  speedRampHint: boolean;
  freezeHint: boolean;
  flashes: number[];
  keyframePath: string | null;
}

export interface VideoMeasurement {
  duration: number;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  cutThreshold: number;
  shots: MeasuredShot[];
}

export interface ProgressEvent {
  stage: string;
  progress: number;
  message: string;
}

// -- Example blueprint (server `VideoBlueprint` + summary) ------------------------------

export interface ShotLabel {
  shotType?: string;
  subject?: string;
  action?: string;
  camera?: string;
  onScreenText?: string | null;
  textStyle?: string | null;
  effects?: string[];
  color?: string;
  role?: string;
  confidence?: number;
}

export type BlueprintShot = Omit<MeasuredShot, 'keyframePath'> & { label: ShotLabel | null };

export interface BlueprintSection {
  name: string;
  start: number;
  end: number;
}

export interface Blueprint {
  duration: number;
  width: number;
  height: number;
  fps: number;
  shots: BlueprintShot[];
  beats: {
    bpm: number | null;
    confidence: string;
    beats: Array<{ time: number; strength: number }>;
  } | null;
  stats: {
    shots: number;
    medianShot: number;
    shortestShot: number;
    longestShot: number;
    cutsPerMinute: number | null;
    cutsOnBeat: number | null;
    transitions: Record<string, number>;
  };
  sections?: BlueprintSection[];
  hero?: { start: number; end: number } | null;
  techniques?: string[];
  summary?: string;
}

export interface ReferenceInfo {
  path: string;
  displayName: string;
  sourceUrl: string | null;
  sourceType: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
}

// -- Source index -------------------------------------------------------------------

export interface SourceSegment {
  index: number;
  start: number;
  end: number;
  motion: number;
  brightness: number;
  saturation: number;
  description?: string;
  shotType?: string;
  subject?: string;
  camera?: string;
  quality?: 'good' | 'soft' | 'shaky' | 'dark' | 'overexposed' | 'unusable';
  hero?: number;
  text?: string | null;
  focus?: { x: number; y: number };
}

/** content hash → chunk key → labelled segments. */
export type SourceIndex = Record<string, Record<string, { segments: SourceSegment[] }>>;

export interface SpeechSegment {
  start: number;
  end: number;
  text: string;
  speakerId: string | null;
  speakerName?: string;
  speakerPosition?: 'left' | 'center' | 'right' | 'wide';
}

/** Content hash to timed speech turns. Speaker IDs are provisional within each audio chunk. */
export type SpeechIndex = Record<string, SpeechSegment[]>;

// -- Edit document ------------------------------------------------------------------

export const SHOT_MOVES = [
  'none',
  'push-in',
  'pull-out',
  'pan-left',
  'pan-right',
  'punch',
  'shake',
] as const;
export const SHOT_TRANSITIONS = ['cut', 'flash', 'dip', 'dissolve'] as const;
export const OVERLAY_LANES = ['graphics', 'text', 'captions', 'sponsor'] as const;

export type ShotMove = (typeof SHOT_MOVES)[number];
export type ShotTransition = (typeof SHOT_TRANSITIONS)[number];
export const SHOT_FITS = ['cover', 'contain-blur'] as const;
export const CAMERA_EASES = ['smooth', 'snap', 'linear'] as const;
export type CameraEase = (typeof CAMERA_EASES)[number];
/** One camera keyframe: at `at` s into the shot, centre on source point (x, y) at `zoom`. */
export const MARK_TYPES = ['highlight', 'click', 'callout', 'cursor'] as const;
export type MarkType = (typeof MARK_TYPES)[number];
/**
 * An annotation drawn on footage, in the clip's own coordinates (0–1 of its frame, the same as
 * screen activity), so it stays on the UI element while the camera moves.
 */
export interface ShotMark {
  type: MarkType;
  /** Seconds into the shot. */
  at: number;
  duration: number;
  /** Point (click, callout anchor) or top-left corner (highlight). */
  x: number;
  y: number;
  /** Highlight size. */
  w?: number;
  h?: number;
  /** Callout text, a few words. */
  text?: string;
  /** Callout side relative to its point. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Highlight: dim everything else. */
  dim?: boolean;
  /** Accent colour, #rrggbb. */
  color?: string;
  /** Cursor: where it goes, in shot seconds, and when it clicks. */
  path?: Array<{ at: number; x: number; y: number }>;
  clicks?: number[];
}

export interface CameraKey {
  at: number;
  x: number;
  y: number;
  zoom: number;
  /** How the camera arrives at this key from the previous one (default smooth). */
  ease?: CameraEase;
}
export type ShotFit = (typeof SHOT_FITS)[number];
export type OverlayLane = (typeof OVERLAY_LANES)[number];
export type AspectRatio = SupportedTargetAspectRatio;
export type MotionGraphicsLevel = 'none' | 'light' | 'full';

export interface ShotAlternate {
  mediaId: string;
  sourceIn: number;
  description: string;
}

export type VariableValue = string | number | boolean;

/** A full-frame composition the AI designed, played as a shot instead of footage. */
export interface ShotScene {
  composition: string;
  label: string;
  variables: Record<string, VariableValue>;
}

/** One block on the video lane: the user's footage or photo (`mediaId`), or a designed `scene`. */
export interface EditShot {
  id: string;
  mediaId: string | null;
  scene: ShotScene | null;
  sourceIn: number;
  duration: number;
  speed: number;
  move: ShotMove;
  transitionIn: ShotTransition;
  refShot: number | null;
  description: string;
  alternates: ShotAlternate[];
  /** Optional source crop for a confirmed speaker or visual focal point. */
  framing?: { x: number; y: number; zoom: number };
  /**
   * How footage fills the frame. `cover` (default) crops to fill; `contain-blur` shows the whole
   * clip over a blurred copy of itself, for footage whose shape differs from the video's
   * (a vertical clip in a landscape video, or the reverse).
   */
  fit?: ShotFit;
  /**
   * Animated camera on footage: keys in time order, each centring on a point of the source frame
   * (0–1) at a zoom (1–4). Use it to punch in on a click and follow the action, then pull back out.
   */
  camera?: CameraKey[];
  /** Highlights, click ripples, callouts and a drawn cursor on this footage. */
  marks?: ShotMark[];
  /** Measured source regions for the playbook's vertical screen/speaker layout. */
  creatorLayout?: {
    /** Omit for a speaker-led full-frame shot; do not invent a card to fill space. */
    top?: { x: number; y: number; width: number; height: number };
    speaker: { x: number; y: number; width: number; height: number };
  };
}

export interface EditOverlay {
  id: string;
  lane: OverlayLane;
  start: number;
  duration: number;
  label: string;
  composition: string;
  variables: Record<string, VariableValue>;
}

export interface EditFormat {
  width: number;
  height: number;
  fps: number;
}

/**
 * The video's shared look, compiled into CSS variables (--kit-bg, --kit-accent, --kit-display, …)
 * and the `kit` motion helpers that every composition uses, so scenes and overlays match.
 */
export interface EditStyle {
  palette?: Partial<Record<'bg' | 'surface' | 'text' | 'muted' | 'accent' | 'accent2', string>>;
  /** Headline font family. */
  display?: string;
  /** Body font family. */
  body?: string;
  /** Corner radius in px for cards and pills. */
  radius?: number;
  /** Motion feel: snappy (default), smooth or bouncy. */
  motion?: 'snappy' | 'smooth' | 'bouncy';
}

export interface EditDocument {
  storyboard?: import('./director/production').Storyboard;
  /** Automatic creator brief revision used to build this edit, for safe retry reuse. */
  creatorSkillEditorialVersion?: number;
  title: string;
  format: EditFormat;
  style?: EditStyle;
  music: { mediaId: string; start: number; volume: number } | null;
  clipAudio: number;
  shots: EditShot[];
  overlays: EditOverlay[];
}

// -- Server records -------------------------------------------------------------------

export type SessionStatus = 'draft' | 'working' | 'ready';
export type RunKind = 'generate' | 'revise' | 'reference' | 'plan';

/** One step of the plan agreed in the planning chat: footage filling the frame, or a designed scene. */
export interface PlanBeat {
  narration?:string;
  motion?:string;
  sound?:string;
  seconds: number;
  kind: 'scene' | 'footage';
  what: string;
  words?: string;
  /** Media ids shown in this beat. */
  media?: string[];
}

export interface VideoPlan {
  direction?:string;
  goal?:string;
  review?:string;
  title: string;
  /** Total length in seconds. */
  seconds: number;
  /** Only without an example. */
  aspect?: AspectRatio;
  tone?: string;
  /** Facts and must-haves the user gave. */
  notes?: string;
  beats: PlanBeat[];
}

export interface VideoRun {
  id: number;
  kind: RunKind;
  status: 'running' | 'completed' | 'failed';
  credits_charged: number;
  refunded: boolean;
  turns: number;
  label_calls: number;
  error: string | null;
}

export interface SessionMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  /** `phase: 'plan'` marks the planning chat; its replies carry the plan when it changed. */
  metadata: { run_id?: number; refunded?: boolean; phase?: 'plan'; plan?: VideoPlan } | null;
  inserted_at: string;
}

export interface VideoSession {
  production?: Partial<import('./director/production').Production>;
  id: number;
  name: string | null;
  status: SessionStatus;
  media_items: MediaItem[];
  reference: ReferenceInfo | null;
  reference_blueprint: Blueprint | null;
  /** Chosen shape for a video without an example; null uses the clips' shape. */
  aspect_ratio: AspectRatio | null;
  motion_graphics: MotionGraphicsLevel;
  /** The AI composes original music when the project has no song. */
  compose_music?: boolean;
  playbook_enabled: boolean;
  creator_profile_id: number | null;
  source_index: SourceIndex | null;
  speech_index: SpeechIndex | null;
  document: EditDocument | null;
  composition_files: Record<string, string> | null;
  thumbnail_url: string | null;
  running_run: VideoRun | null;
  messages: SessionMessage[];
  inserted_at: string;
  updated_at: string;
}

export interface SessionSummary {
  id: number;
  name: string | null;
  status: SessionStatus;
  thumbnail_url: string | null;
  inserted_at: string;
  updated_at: string;
}

export interface VideoPolicy {
  credits: { generate: number; revise: number; reference: number };
  max_output_seconds: number;
  max_label_calls: number;
  max_reference_chunks: number;
}

// -- Agent protocol -------------------------------------------------------------------

export interface ToolCall {
  id: string;
  name:
    | 'set_edit'
    | 'write_file'
    | 'read_file'
    | 'list_files'
    | 'delete_file'
    | 'check'
    | 'compose_music'
    | 'read_screen_activity'
    | 'snapshot'
    | 'read_source_window'
    | 'read_speech_window'
    | 'submit_playbook_package';
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  id: string;
  content: string;
  images?: Array<{ label: string; data: string }>;
}

export type TurnResponse =
  | { type: 'tools'; calls: ToolCall[]; text: string; research_fetches?: number }
  | { type: 'finish'; message: string; research_fetches?: number }
  | { type: 'limit'; research_fetches?: number };

export interface Candidate {
  mediaId: string;
  sourceIn: number;
  maxDuration: number;
  score: number;
  description: string;
}

export interface GenerateBrief {
  format: EditFormat;
  /** Only with an example: the best footage for each of its shots. */
  candidates?: Array<{ refShot: number; duration: number; options: Candidate[] }>;
  music: { mediaId: string; duration: number; bpm: number | null; beats: number[] } | null;
  /** Screen recordings only: clicks, typing, scrolls and screen changes (0–1 frame coordinates). */
  screen?: Record<string, unknown>;
}
