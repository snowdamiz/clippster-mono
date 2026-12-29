import {voiceIssues,type Storyboard} from '../director/production';
import { compileDocument, placeShots, type CompileContext } from '../compiler/compile';
import { COMPOSITION_PATH, documentDuration, validateDocument } from '../director/validate';
import { creatorLayoutIssues } from '../director/creatorLayout';
import { frameScanFindings, frameScanPlan } from '../director/frameScan';
import { scoreSummary, validateScore, type MusicScore } from '../director/musicScore';
import { MAX_SCREEN_WINDOW, screenWindow } from '../director/screenActivity';
import { resolveSounds, scoreUsesShots, shotTimingKey } from '../director/soundEffects';
import { hasCreatorSkillAiCaptions } from '../../services/creatorSkillAiCaptions';
import type { CheckFinding, CheckReport, ScreenActivity, VideoWorkspace } from '../runtime/workspace';
import type {
  EditDocument,
  MediaItem,
  SourceSegment,
  SpeechSegment,
  ToolCall,
  ToolResult,
} from '../types';
import type { CreatorSkillPackage } from '@clippster/shared-types';
import { parseCreatorSkillPackage } from '../../services/creatorSkillPackage';

const MAX_STILLS = 12;
const MAX_IMAGES_PER_TURN = 24;
const MAX_FINDINGS = 40;
const MAX_FILE_CHARS = 200_000;

export interface AgentToolDeps {
  storyboard?:Storyboard;
  requireReview?:boolean;
  workspace: Pick<
    VideoWorkspace,
    'writeFile' | 'readFile' | 'deleteFile' | 'listFiles' | 'check' | 'snapshot' | 'scanFrames'
  >;
  compileContext: CompileContext;
  media: MediaItem[];
  sourceSegments?: Record<string, SourceSegment[]>;
  speechSegments?: Record<string, SpeechSegment[]>;
  /** Clicks, typing and scrolls in screen recordings, by media id. */
  screenActivity?: Record<string, ScreenActivity>;
  maxSeconds: number;
  creatorLayoutSourceId?: string;
  /** Keyframe path of every example shot, by shot index. */
  exampleKeyframes: Array<string | null>;
  snapshotDir: string;
  encodeImage: (path: string) => Promise<string>;
  /**
   * Render a composed score and add it to the project's media (and to `media` and the compile
   * context). Absent where composing isn't available.
   */
  composeMusic?: (score: MusicScore) => Promise<MediaItem>;
  signal?: AbortSignal;
}

/** What the agent has done so far, for the progress steps. */
export interface AgentProgress {
  edited: boolean;
  built: boolean;
  checking: boolean;
  stillsViewed: number;
  problemsFound: number;
  lastCheckOk: boolean | null;
  /** Text overlays in the latest saved edit. */
  titles: number;
  /** Designed scenes in the latest saved edit. */
  scenes: number;
  /** Labels of the graphics overlays in the latest saved edit. */
  graphics: string[];
}

/** Executes the agent's client-side tools against the Hyperframes workspace. */
export class AgentTools {
  document: EditDocument | null;
  playbookPackage: CreatorSkillPackage | null = null;
  /** Shot timing the last composed sound effects were placed against; null when none depend on it. */
  private soundsTiming: string | null = null;
  private readonly generating:boolean;
  private changed=false;
  private viewed=false;
  get needsReview(){return !!this.deps.requireReview && this.changed && (!this.progress.lastCheckOk || !this.viewed);}
  private invalidate(){
    this.changed=true;
    this.viewed=false;
    this.progress.lastCheckOk=null;
    this.progress.stillsViewed=0;
  }
  readonly progress: AgentProgress = {
    edited: false,
    built: false,
    checking: false,
    stillsViewed: 0,
    problemsFound: 0,
    lastCheckOk: null,
    titles: 0,
    scenes: 0,
    graphics: [],
  };

  constructor(
    private readonly deps: AgentToolDeps,
    initialDocument: EditDocument | null
  ) {
    this.generating=initialDocument===null;
    this.document = initialDocument;
  }

  async run(calls: ToolCall[]): Promise<ToolResult[]> {
    const results: ToolResult[] = [];
    let imageBudget = MAX_IMAGES_PER_TURN;
    for (const call of calls) {
      if (this.deps.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      try {
        const result = await this.execute(call, imageBudget);
        imageBudget -= result.images?.length ?? 0;
        results.push({ id: call.id, ...result });
      } catch (error) {
        if (this.deps.signal?.aborted) throw error;
        results.push({
          id: call.id,
          content: `Error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }
    if(this.deps.requireReview && this.changed && results.length){
      const last=results[results.length-1];
      last.content+='\n[Production review '+(this.needsReview?'pending':'passed')+']';
    }
    return results;
  }

  private async execute(call: ToolCall, imageBudget: number): Promise<Omit<ToolResult, 'id'>> {
    const args = call.arguments ?? {};
    switch (call.name) {
      case 'set_edit':
        return { content: await this.setEdit(args.document) };
      case 'write_file':
        return { content: await this.writeFile(args.path, args.content) };
      case 'read_file':
        return { content: await this.readFile(args.path) };
      case 'list_files':
        return { content: (await this.authoredFiles()).join('\n') || 'No files yet.' };
      case 'delete_file':
        return { content: await this.deleteFile(args.path) };
      case 'check':
        return { content: await this.check() };
      case 'snapshot':
        return this.snapshot(args.times, imageBudget);
      case 'compose_music':
        return { content: await this.composeMusic(args.score) };
      case 'read_source_window':
        return { content: this.readSourceWindow(args.mediaId, args.start, args.end) };
      case 'read_speech_window':
        return { content: this.readSpeechWindow(args.mediaId, args.start, args.end) };
      case 'read_screen_activity':
        return { content: this.readScreenActivity(args.mediaId, args.start, args.end) };
      case 'submit_playbook_package': {
        const parsed = parseCreatorSkillPackage(args.package);
        if (parsed.error || !parsed.package) return { content: `Package not saved: ${parsed.error}` };
        this.playbookPackage = parsed.package;
        return { content: `Saved playbook package: ${parsed.package.claims.length} claims, ${parsed.package.sources.length} sources, ${parsed.package.platformCopy.length} copy drafts.` };
      }
      default:
        return { content: `Unknown tool ${String(call.name)}.` };
    }
  }

  private async composeMusic(input: unknown): Promise<string> {
    if (!this.deps.composeMusic) return 'Composing music is not available here.';
    const { score, errors } = validateScore(input);
    if (!score) return `Not composed. Fix these and call compose_music again:\n- ${errors.join('\n- ')}`;
    const song = score.bed ? this.deps.media.find((item) => item.id === score.bed!.mediaId) : undefined;
    if (score.bed && (!song || song.kind !== 'audio' || song.generated))
      return "Not composed. bed.mediaId must be one of the user's songs.";
    const sounds = resolveSounds(score, this.document, this.deps.screenActivity);
    if (sounds.errors.length) return `Not composed. Fix these and call compose_music again:\n- ${sounds.errors.join('\n- ')}`;
    const { screenSounds: _auto, ...rest } = score;
    const resolved: MusicScore = {
      ...rest,
      ...(score.bed && song && { bed: { ...score.bed, path: song.path } }),
      ...(sounds.effects.length ? { effects: sounds.effects } : { effects: undefined }),
      ...(sounds.typing.length ? { typing: sounds.typing } : { typing: undefined }),
    };
    const item = await this.deps.composeMusic(resolved);
    this.soundsTiming = scoreUsesShots(score) && this.document ? shotTimingKey(this.document) : null;
    return scoreSummary(resolved, item.id);
  }

  private readSourceWindow(mediaId: unknown, start: unknown, end: unknown): string {
    if (
      typeof mediaId !== 'string' ||
      typeof start !== 'number' ||
      typeof end !== 'number' ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      end - start > 120
    ) {
      return 'Provide a mediaId and a source time window up to 120 seconds.';
    }
    if (!this.deps.media.some((item) => item.id === mediaId)) return 'Unknown mediaId.';
    const segments = (this.deps.sourceSegments?.[mediaId] ?? [])
      .filter((segment) => segment.end > start && segment.start < end)
      .slice(0, 60);
    return segments.length ? JSON.stringify(segments) : 'No indexed segments in that window.';
  }

  private readScreenActivity(mediaId: unknown, start: unknown, end: unknown): string {
    if (
      typeof mediaId !== 'string' ||
      typeof start !== 'number' ||
      typeof end !== 'number' ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      end - start > MAX_SCREEN_WINDOW
    ) {
      return `Provide a mediaId and a time window up to ${MAX_SCREEN_WINDOW} seconds.`;
    }
    const activity = this.deps.screenActivity?.[mediaId];
    if (!activity) return 'That clip is not a screen recording with detected activity.';
    return JSON.stringify(screenWindow(activity, start, end));
  }

  private readSpeechWindow(mediaId: unknown, start: unknown, end: unknown): string {
    if (
      typeof mediaId !== 'string' ||
      typeof start !== 'number' ||
      typeof end !== 'number' ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      end - start > 120
    ) {
      return 'Provide a mediaId and a speech time window up to 120 seconds.';
    }
    if (!this.deps.media.some((item) => item.id === mediaId)) return 'Unknown mediaId.';
    const turns = (this.deps.speechSegments?.[mediaId] ?? [])
      .filter((turn) => turn.end > start && turn.start < end)
      .slice(0, 100);
    return turns.length ? JSON.stringify(turns) : 'No analyzed speech in that window.';
  }

  private async authoredFiles(): Promise<string[]> {
    return (await this.deps.workspace.listFiles()).filter(
      (path) => path === 'index.html' || COMPOSITION_PATH.test(path)
    );
  }

  private async compositionFiles(): Promise<string[]> {
    return (await this.authoredFiles()).filter((path) => path !== 'index.html');
  }

  private async setEdit(input: unknown): Promise<string> {
    const { document, errors, warnings } = validateDocument(input, {
      media: this.deps.media,
      maxSeconds: this.deps.maxSeconds,
      exampleShots: this.deps.exampleKeyframes.length,
      files: await this.compositionFiles(),
      requireFiles: false,
    });
    if(this.deps.storyboard){
      document.storyboard=this.deps.storyboard;
      errors.push(...voiceIssues(document));
      if(this.generating && Math.abs(documentDuration(document)-this.deps.storyboard.seconds)>0.12)
        errors.push('Match the approved storyboard duration of '+this.deps.storyboard.seconds+' seconds.');
    }
    if (this.deps.creatorLayoutSourceId) errors.push(...creatorLayoutIssues(document, this.deps.creatorLayoutSourceId));
    if (this.deps.creatorLayoutSourceId && this.deps.speechSegments?.[this.deps.creatorLayoutSourceId]?.length && !hasCreatorSkillAiCaptions(document)) {
      errors.push('Create the AI-designed speech caption track on the captions lane using the supplied word timing. The app does not add captions for you.');
    }
    if (errors.length)
      return `Not saved. Fix these and resubmit the whole document:\n- ${errors.join('\n- ')}`;

    await this.deps.workspace.writeFile(
      'index.html',
      compileDocument(document, this.deps.compileContext)
    );
    this.invalidate();
    this.document = document;
    const text = document.overlays.filter((overlay) => overlay.lane === 'text').length;
    const scenes = document.shots.filter((shot) => shot.scene).length;
    this.progress.edited = true;
    this.progress.titles = text;
    this.progress.scenes = scenes;
    this.progress.graphics = document.overlays
      .filter((overlay) => overlay.lane === 'graphics')
      .map((overlay) => overlay.label);

    const starts = placeShots(document)
      .map((shot) => `${shot.id}@${shot.start}`)
      .join(' ');
    const lines = [
      `Saved and compiled: ${document.shots.length} shots (${scenes} designed scenes), ${documentDuration(document)} s, ${text} text and ${document.overlays.length - text} graphics overlays.`,
      `Shot starts (frame-snapped): ${starts}`,
    ];
    if (warnings.length) lines.push(`Notes:\n- ${warnings.join('\n- ')}`);
    return lines.join('\n');
  }

  private async writeFile(path: unknown, content: unknown): Promise<string> {
    if (typeof path !== 'string' || !COMPOSITION_PATH.test(path))
      return 'Only compositions/<name>.html can be written.';
    if (typeof content !== 'string' || !content.trim()) return 'The file content is empty.';
    if (content.length > MAX_FILE_CHARS)
      return `The file is too large (limit ${MAX_FILE_CHARS} characters).`;
    await this.deps.workspace.writeFile(path, content);
    this.invalidate();
    this.progress.built = true;
    return `Saved ${path}.`;
  }

  private async readFile(path: unknown): Promise<string> {
    if (typeof path !== 'string' || (path !== 'index.html' && !COMPOSITION_PATH.test(path))) {
      return 'Only index.html and compositions/<name>.html can be read.';
    }
    if (!(await this.authoredFiles()).includes(path)) return `${path} doesn't exist.`;
    return this.deps.workspace.readFile(path);
  }

  private async deleteFile(path: unknown): Promise<string> {
    if (typeof path !== 'string' || !COMPOSITION_PATH.test(path))
      return 'Only compositions/<name>.html can be deleted.';
    const users = [
      ...(this.document?.shots.filter((shot) => shot.scene?.composition === path) ?? []),
      ...(this.document?.overlays.filter((overlay) => overlay.composition === path) ?? []),
    ].map((block) => block.id);
    if (users.length) return `Not deleted: ${path} is still used by ${users.join(', ')}.`;
    await this.deps.workspace.deleteFile(path);
    this.invalidate();
    return `Deleted ${path}.`;
  }

  private async check(): Promise<string> {
    if (!this.document) return 'Submit the edit with set_edit first.';
    this.progress.checking = true;
    this.progress.lastCheckOk=null;
    this.viewed=false;
    const report = await this.deps.workspace.check({ signal: this.deps.signal });
    const findings = collectFindings(report).filter((finding) => !isExpectedFinding(finding, this.document));
    const frames = report.browserSkipped ? [] : await this.scanFrames();
    if (this.soundsTiming && this.soundsTiming !== shotTimingKey(this.document))
      frames.push('[warning] sounds-stale: shots changed since compose_music placed the sound effects, so clicks and typing no longer line up. Call compose_music again with the same score.');
    const frameErrors = frames.filter((line) => line.startsWith('[error]')).length;
    const errors = findings.filter((finding) => finding.severity === 'error').length + frameErrors;
    const ok = report.ok && !report.browserSkipped && errors===0;
    this.progress.problemsFound += errors;
    this.progress.lastCheckOk = ok;
    const skipped = report.browserSkipped
      ? 'Runtime, layout, contrast and frame checks did not run because of the lint errors above. Fix them and call check again.'
      : null;
    if (ok && !findings.length && !frames.length)
      return 'All checks passed: lint, runtime, layout, contrast and frames (no washed-out, blank or frozen scene stretches).';
    const shown = findings.slice(0, MAX_FINDINGS);
    const isError = (line: string) => line.startsWith('[error]');
    const lines = [
      ...shown.filter((finding) => finding.severity === 'error').map(formatFinding),
      ...frames.filter(isError),
      ...shown.filter((finding) => finding.severity !== 'error').map(formatFinding),
      ...frames.filter((line) => !isError(line)),
    ];
    if (findings.length > MAX_FINDINGS) lines.push(`…and ${findings.length - MAX_FINDINGS} more.`);
    if (skipped) lines.push(skipped);
    return `${ok ? 'Passed with warnings' : `Failed with ${errors} error${errors === 1 ? '' : 's'}`}:\n${lines.join('\n')}`;
  }

  /** Whole-frame defects in designed scenes (washed out, blank, frozen), which the check can't see. */
  private async scanFrames(): Promise<string[]> {
    const document = this.document;
    const scan = this.deps.workspace.scanFrames;
    if (!document || !scan) return [];
    const { times } = frameScanPlan(document);
    if (!times.length) return [];
    try {
      const { samples } = await scan.call(this.deps.workspace, times, document.format, { signal: this.deps.signal });
      return frameScanFindings(document, samples);
    } catch (error) {
      if (this.deps.signal?.aborted) throw error;
      return [this.deps.requireReview?'[error] Unable to sample the rendered frames. Run check again.':'[warning] Frame scan unavailable.'];
    }
  }

  private async snapshot(times: unknown, imageBudget: number): Promise<Omit<ToolResult, 'id'>> {
    if (!this.document) return { content: 'Submit the edit with set_edit first.' };
    this.progress.checking = true;
    const placed = placeShots(this.document);
    const total = documentDuration(this.document);
    const lastFrame = Math.max(0, total - 1 / this.document.format.fps);
    const requested = Array.isArray(times)
      ? times.filter((t): t is number => typeof t === 'number' && Number.isFinite(t))
      : [];
    const stillLimit = Math.min(MAX_STILLS, Math.floor(imageBudget / 2));
    const at = [
      ...new Set(
        requested.map((t) => Math.round(Math.min(Math.max(t, 0), lastFrame) * 1000) / 1000)
      ),
    ]
      .sort((a, b) => a - b)
      .slice(0, stillLimit);
    if (!at.length)
      return {
        content:
          imageBudget < 2
            ? 'No room for more stills this turn.'
            : 'Give at least one time inside the video.',
      };

    const { files } = await this.deps.workspace.snapshot(at, this.deps.snapshotDir, undefined, {
      signal: this.deps.signal,
    });
    const byIndex = new Map(
      files.map((file) => [Number(/frame-(\d+)-/.exec(file)?.[1] ?? -1), file])
    );
    const images: NonNullable<ToolResult['images']> = [];
    const missing: number[] = [];

    for (const [index, time] of at.entries()) {
      const file = byIndex.get(index);
      if (!file) {
        missing.push(time);
        continue;
      }
      images.push({ label: `Yours at ${time} s`, data: await this.deps.encodeImage(file) });
      const shot =
        this.document.shots[placed.findIndex((entry) => time >= entry.start && time < entry.end)];
      const keyframe = shot?.refShot != null ? this.deps.exampleKeyframes[shot.refShot] : null;
      if (keyframe)
        images.push({
          label: `Example shot ${shot.refShot} (matched to ${shot.id})`,
          data: await this.deps.encodeImage(keyframe),
        });
    }
    if(this.progress.lastCheckOk && images.some(image=>image.label.startsWith('Yours')))this.viewed=true;
    this.progress.stillsViewed += images.filter((image) => image.label.startsWith('Yours')).length;

    const notes = [
      this.deps.exampleKeyframes.length
        ? `${images.length} images below: each of your stills, followed by the example frame of the shot it answers (when it has one).`
        : `${images.length} stills below.`,
    ];
    if (requested.length > at.length) notes.push(`Only ${at.length} stills fit in this turn.`);
    if (missing.length) notes.push(`No still came back for ${missing.join(', ')} s.`);
    return { content: notes.join(' '), images };
  }
}

/**
 * Findings our own compiled structures trip on purpose: a contain-blur shot plays its clip twice
 * (blurred backdrop + contained foreground), and a camera move translates the clip's layer far
 * past the frame while zoomed in.
 */
function isExpectedFinding(finding: CheckFinding, document: EditDocument | null | undefined): boolean {
  if (!document) return false;
  if (finding.code === 'duplicate_media_discovery_risk') return document.shots.some((shot) => shot.fit === 'contain-blur');
  if (finding.code === 'escaped_container' && finding.selector) {
    const id = /^#shot-(.+)-cam$/.exec(finding.selector)?.[1];
    return Boolean(id && document.shots.some((shot) => shot.id === id && shot.camera?.length));
  }
  return false;
}

function collectFindings(report: CheckReport): CheckFinding[] {
  return [report.lint, report.runtime, report.layout, report.contrast]
    .flatMap((section) => section?.findings ?? [])
    .sort((a, b) =>
      a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : b.severity === 'error' ? 1 : 0
    );
}

function formatFinding(finding: CheckFinding): string {
  const where = [
    finding.sourceFile,
    finding.selector,
    finding.time != null ? `@${finding.time}s` : null,
  ]
    .filter(Boolean)
    .join(' ');
  return `[${finding.severity}] ${finding.code}: ${finding.message}${where ? ` (${where})` : ''}${finding.fixHint ? ` Fix: ${finding.fixHint}` : ''}`;
}
