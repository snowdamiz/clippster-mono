import { describe, expect, it, vi } from 'vitest';
import type { CheckReport } from '../runtime/workspace';
import type { MediaItem, ToolCall } from '../types';
import { AgentTools, type AgentToolDeps } from './tools';

const media: MediaItem[] = [
  {
    id: 'm1',
    name: 'a.mp4',
    kind: 'video',
    path: 'C:/a.mp4',
    duration: 30,
    width: 1920,
    height: 1080,
    hasAudio: false,
    contentHash: 'h1',
  },
];

const section = (findings: CheckReport['lint']['findings'] = []) => ({
  ok: !findings.some((f) => f.severity === 'error'),
  errorCount: 0,
  warningCount: 0,
  findings,
});

function setup(overrides: Partial<AgentToolDeps> = {}) {
  const files = new Map<string, string>();
  const workspace = {
    writeFile: vi.fn(async (path: string, content: string) => {
      files.set(path, content);
      return { path, bytes: content.length };
    }),
    readFile: vi.fn(async (path: string) => files.get(path) ?? ''),
    deleteFile: vi.fn(async (path: string) => files.delete(path)),
    listFiles: vi.fn(async () => [...files.keys(), 'hyperframes.json'].sort()),
    check: vi.fn(
      async (): Promise<CheckReport> => ({
        ok: false,
        lint: section([
          {
            code: 'missing_timeline',
            severity: 'error',
            message: 'No timeline',
            sourceFile: 'compositions/title.html',
            fixHint: 'Register it',
          },
        ]),
        runtime: section(),
        layout: section([
          { code: 'overflow', severity: 'warning', message: 'Text overflows', time: 1.5 },
        ]),
        contrast: section(),
      })
    ),
    snapshot: vi.fn(async (times: number[], outDir: string) => ({
      outDir,
      files: times.map((t, i) => `${outDir}/frame-0${i}-at-${t}s.png`),
    })),
  };
  const deps: AgentToolDeps = {
    workspace,
    compileContext: {
      gsapSrc: 'assets/vendor/gsap.min.js',
      fonts: [],
      media: { m1: { src: 'assets/media/m1.mp4', kind: 'video', duration: 30, hasAudio: false } },
    },
    media,
    maxSeconds: 60,
    exampleKeyframes: ['C:/ref/keyframes/shot-0000.jpg', null],
    snapshotDir: 'C:/session/snapshots',
    encodeImage: vi.fn(async (path: string) => `b64:${path}`),
    ...overrides,
  };
  return { tools: new AgentTools(deps, null), workspace, files };
}

const call = (
  name: ToolCall['name'],
  args: Record<string, unknown> = {},
  id: string = name
): ToolCall => ({ id, name, arguments: args });

const document = {
  title: 'Test',
  format: { width: 1920, height: 1080, fps: 30 },
  music: null,
  shots: [
    { id: 's1', mediaId: 'm1', sourceIn: 0, duration: 2, refShot: 0 },
    { id: 's2', mediaId: 'm1', sourceIn: 4, duration: 3, refShot: 1 },
  ],
  overlays: [
    {
      id: 't1',
      lane: 'text',
      start: 0,
      duration: 2,
      label: 'Hi',
      composition: 'compositions/title.html',
      variables: { text: 'HI' },
    },
  ],
};

describe('AgentTools', () => {
  it('requires successful checks and fresh stills for every changed cut',async()=>{
    const {tools,workspace}=setup({requireReview:true});
    const save=call('set_edit',{document:{...document,overlays:[]}});
    const check=call('check'),snap=call('snapshot',{times:[1]});
    await tools.run([save,check,snap]);
    expect(tools.needsReview).toBe(true);
    workspace.check.mockResolvedValue({ok:true,lint:section(),runtime:section(),layout:section(),contrast:section()});
    const result=await tools.run([check,snap]);
    expect(result[1].content).toContain('[Production review passed]');
    expect(tools.needsReview).toBe(false);
    await tools.run([call('write_file',{path:'compositions/intro.html',content:'hello'})]);
    expect(tools.needsReview).toBe(true);
    await tools.run([snap,check]);
    expect(tools.needsReview).toBe(true);
  });
  it('requires authored captions for spoken playbook edits instead of relying on an app fallback', async () => {
    const { tools } = setup({ creatorLayoutSourceId: 'm1', speechSegments: { m1: [{ start: 0, end: 1, text: 'Hello', speakerId: null }] } });
    const [missing] = await tools.run([call('set_edit', { document })]);
    expect(missing.content).toContain('The app does not add captions for you');
    const [saved] = await tools.run([call('set_edit', { document: { ...document, overlays: [{ ...document.overlays[0], lane: 'captions' }] } })]);
    expect(saved.content).toContain('Saved and compiled');
  });
  it('reads only the requested source and speech window, with provisional speaker labels', async () => {
    const { tools } = setup({
      sourceSegments: {
        m1: [
          { index: 0, start: 0, end: 4, motion: 0, brightness: 0.5, saturation: 0.5 },
          { index: 1, start: 4, end: 8, motion: 0, brightness: 0.5, saturation: 0.5 },
        ],
      },
      speechSegments: {
        m1: [
          { start: 0, end: 2, text: 'Opening', speakerId: '0:1' },
          { start: 5, end: 7, text: 'Reply', speakerId: '0:2', speakerName: 'Guest' },
        ],
      },
    });
    const [source, speech, invalid] = await tools.run([
      call('read_source_window', { mediaId: 'm1', start: 4, end: 8 }),
      call('read_speech_window', { mediaId: 'm1', start: 4, end: 8 }),
      call('read_speech_window', { mediaId: 'm1', start: 0, end: 121 }),
    ]);
    expect(JSON.parse(source.content)).toHaveLength(1);
    expect(JSON.parse(speech.content)).toEqual([
      { start: 5, end: 7, text: 'Reply', speakerId: '0:2', speakerName: 'Guest' },
    ]);
    expect(invalid.content).toContain('up to 120 seconds');
  });

  it('validates and compiles set_edit, noting unwritten compositions', async () => {
    const { tools, files } = setup();
    const [bad] = await tools.run([call('set_edit', { document: { ...document, shots: [] } })]);
    expect(bad.content).toContain('Not saved.');
    expect(tools.document).toBeNull();

    const [ok] = await tools.run([call('set_edit', { document })]);
    expect(ok.content).toContain(
      'Saved and compiled: 2 shots (0 designed scenes), 5 s, 1 text and 0 graphics overlays.'
    );
    expect(ok.content).toContain('Shot starts (frame-snapped): s1@0 s2@2');
    expect(ok.content).toContain("compositions/title.html hasn't been written yet.");
    expect(files.get('index.html')).toContain('data-composition-src="compositions/title.html"');
    expect(tools.progress.edited).toBe(true);
  });

  it('guards file paths and deleting compositions in use', async () => {
    const { tools } = setup();
    await tools.run([call('set_edit', { document })]);
    const results = await tools.run([
      call('write_file', { path: 'index.html', content: 'x' }, 'a'),
      call('write_file', { path: 'compositions/title.html', content: '<html></html>' }, 'b'),
      call('read_file', { path: 'compositions/title.html' }, 'c'),
      call('list_files', {}, 'd'),
      call('delete_file', { path: 'compositions/title.html' }, 'e'),
    ]);
    expect(results.map((r) => r.content)).toEqual([
      'Only compositions/<name>.html can be written.',
      'Saved compositions/title.html.',
      '<html></html>',
      'compositions/title.html\nindex.html',
      'Not deleted: compositions/title.html is still used by t1.',
    ]);
  });

  it('formats check findings with errors first', async () => {
    const { tools } = setup();
    expect((await tools.run([call('check')]))[0].content).toBe(
      'Submit the edit with set_edit first.'
    );
    await tools.run([call('set_edit', { document })]);
    const [result] = await tools.run([call('check')]);
    expect(result.content).toBe(
      'Failed with 1 error:\n[error] missing_timeline: No timeline (compositions/title.html) Fix: Register it\n[warning] overflow: Text overflows (@1.5s)'
    );
    expect(tools.progress).toMatchObject({ problemsFound: 1, lastCheckOk: false, checking: true });
  });

  it('pairs stills with the matched example keyframe and clamps times', async () => {
    const { tools, workspace } = setup();
    await tools.run([call('set_edit', { document })]);
    const [result] = await tools.run([call('snapshot', { times: [3, 1, 1, 99, 'x'] })]);
    expect(workspace.snapshot).toHaveBeenCalledWith(
      [1, 3, 4.967],
      'C:/session/snapshots',
      undefined,
      { signal: undefined }
    );
    expect(result.images?.map((image) => image.label)).toEqual([
      'Yours at 1 s',
      'Example shot 0 (matched to s1)',
      'Yours at 3 s',
      'Yours at 4.967 s',
    ]);
    expect(result.images?.[1].data).toBe('b64:C:/ref/keyframes/shot-0000.jpg');
    expect(tools.progress.stillsViewed).toBe(3);
  });

  it('adds whole-frame scan findings for designed scenes to a passing check', async () => {
    const scanFrames = vi.fn(async (times: number[]) => ({
      samples: times.map((time, i) => ({
        time,
        mean: time < 0.5 ? 178 : 113,
        std: time < 0.5 ? 29 : 54,
        thumb: Array.from({ length: 144 }, (_, k) => 40 + ((k + i * 7) % 13)),
      })),
    }));
    const { tools, workspace } = setup();
    workspace.check.mockResolvedValue({ ok: true, lint: section(), runtime: section(), layout: section(), contrast: section() });
    Object.assign(workspace, { scanFrames });
    const sceneDocument = {
      ...document,
      overlays: [],
      shots: [{ id: 'callout', scene: { composition: 'compositions/callout.html', label: 'Callout', variables: {} }, duration: 2 }, document.shots[0]],
    };
    await tools.run([call('set_edit', { document: sceneDocument })]);
    const [result] = await tools.run([call('check')]);
    expect(scanFrames).toHaveBeenCalledWith(expect.arrayContaining([0, 0.1, 1.9]), sceneDocument.format, { signal: undefined });
    expect(scanFrames.mock.calls[0][0]).not.toContain(2.5);
    expect(result.content).toMatch(/^Failed with 1 error:\n\[error\] frame-washout: the whole frame is washed out from 0 to 0.4 s in callout \(Callout\)/);
    expect(tools.progress.lastCheckOk).toBe(false);

    scanFrames.mockImplementation(async (times: number[]) => ({
      samples: times.map((time, i) => ({ time, mean: 113, std: 54, thumb: Array.from({ length: 144 }, (_, k) => 40 + ((k + i * 7) % 13)) })),
    }));
    expect((await tools.run([call('check')]))[0].content).toBe(
      'All checks passed: lint, runtime, layout, contrast and frames (no washed-out, blank or frozen scene stretches).'
    );
  });

  it('says when lint errors stopped the browser checks', async () => {
    const scanFrames = vi.fn();
    const { tools, workspace } = setup();
    Object.assign(workspace, { scanFrames });
    workspace.check.mockResolvedValue({
      ok: false,
      browserSkipped: true,
      lint: section([{ code: 'gsap_css_property', severity: 'error', message: 'letterSpacing tween' }]),
      runtime: section(),
      layout: section(),
      contrast: section(),
    });
    await tools.run([call('set_edit', { document })]);
    const [result] = await tools.run([call('check')]);
    expect(result.content).toBe(
      'Failed with 1 error:\n[error] gsap_css_property: letterSpacing tween\nRuntime, layout, contrast and frame checks did not run because of the lint errors above. Fix them and call check again.'
    );
    expect(scanFrames).not.toHaveBeenCalled();
  });

  it('drops the duplicate-media warning only when a shot uses a blurred backdrop', async () => {
    const { tools, workspace } = setup();
    workspace.check.mockResolvedValue({
      ok: true,
      lint: section([
        { code: 'duplicate_media_discovery_risk', severity: 'warning', message: 'Detected 2 matching video entries' },
      ]),
      runtime: section(),
      layout: section(),
      contrast: section(),
    });
    await tools.run([call('set_edit', { document: { ...document, overlays: [] } })]);
    expect((await tools.run([call('check')]))[0].content).toContain('duplicate_media_discovery_risk');

    const blurred = { ...document, overlays: [], shots: [{ ...document.shots[0], fit: 'contain-blur' }, document.shots[1]] };
    await tools.run([call('set_edit', { document: blurred })]);
    expect((await tools.run([call('check')]))[0].content).toMatch(/^All checks passed/);
  });

  it('reads screen activity for a recording in a bounded window', async () => {
    const { tools } = setup({
      screenActivity: {
        m1: {
          screen: true, stillShare: 0.9, fps: 10, start: 0, duration: 30,
          events: [{ type: 'click', time: 4.2, x: 0.3, y: 0.6, response: 'change' }, { type: 'click', time: 40, x: 0.3, y: 0.6, response: 'change' }],
          cursor: [{ time: 4, x: 0.3, y: 0.6 }],
          counts: { click: 2 },
        },
      },
    });
    const [ok, bad, missing] = await tools.run([
      call('read_screen_activity', { mediaId: 'm1', start: 0, end: 10 }, 'a'),
      call('read_screen_activity', { mediaId: 'm1', start: 0, end: 500 }, 'b'),
      call('read_screen_activity', { mediaId: 'm9', start: 0, end: 10 }, 'c'),
    ]);
    expect(JSON.parse(ok.content)).toEqual({ events: [{ type: 'click', time: 4.2, x: 0.3, y: 0.6, response: 'change' }], cursor: [{ time: 4, x: 0.3, y: 0.6 }] });
    expect(bad.content).toContain('up to 120 seconds');
    expect(missing.content).toContain('not a screen recording');
  });

  it('places screen sounds through the edit and warns when shots move afterwards', async () => {
    const composeMusic = vi.fn(async () => ({ ...media[0], id: 'g1', kind: 'audio' as const, generated: true }));
    const { tools, workspace } = setup({
      composeMusic,
      screenActivity: {
        m1: { screen: true, stillShare: 0.9, fps: 10, start: 0, duration: 30, events: [{ type: 'click', time: 5, x: 0.2, y: 0.2, response: 'change' }], cursor: [], counts: { click: 1 } },
      },
    });
    workspace.check.mockResolvedValue({ ok: true, lint: section(), runtime: section(), layout: section(), contrast: section() });
    const score = { bpm: 120, style: 'house', key: 'C', sections: [{ bars: 4, energy: 'mid', chords: ['C'] }], hits: [], screenSounds: true };
    const [early] = await tools.run([call('compose_music', { score })]);
    expect(early.content).toContain('set_edit first');
    await tools.run([call('set_edit', { document: { ...document, overlays: [] } })]);
    const [ok] = await tools.run([call('compose_music', { score })]);
    // s2 shows the clip from 4 s starting at 2 s, so the click at 5 s lands at 3 s.
    expect(composeMusic).toHaveBeenCalledWith(expect.objectContaining({ effects: [{ time: 3, sound: 'click' }] }));
    expect(ok.content).toContain('Sound effects: 1 placed');
    expect((await tools.run([call('check')]))[0].content).toMatch(/^All checks passed/);
    await tools.run([call('set_edit', { document: { ...document, overlays: [], shots: [{ ...document.shots[0], duration: 3 }, document.shots[1]] } })]);
    expect((await tools.run([call('check')]))[0].content).toContain('sounds-stale');
  });

  it('drops the escaped-container warning only for the camera layer of a camera shot', async () => {
    const { tools, workspace } = setup();
    workspace.check.mockResolvedValue({
      ok: true,
      lint: section(),
      runtime: section(),
      layout: section([
        { code: 'escaped_container', severity: 'warning', message: 'far outside', selector: '#shot-s1-cam' },
        { code: 'escaped_container', severity: 'warning', message: 'far outside', selector: '#badge' },
      ]),
      contrast: section(),
    });
    const camera = [{ at: 0, x: 0.5, y: 0.5, zoom: 1 }, { at: 1, x: 0.5, y: 0.5, zoom: 2 }];
    await tools.run([call('set_edit', { document: { ...document, overlays: [], shots: [{ ...document.shots[0], camera }, document.shots[1]] } })]);
    const [result] = await tools.run([call('check')]);
    expect(result.content).not.toContain('#shot-s1-cam');
    expect(result.content).toContain('#badge');
  });

  it('composes music through the project and reports its beat grid', async () => {
    const composeMusic = vi.fn(async () => ({ ...media[0], id: 'g1', kind: 'audio' as const, generated: true }));
    const { tools } = setup({ composeMusic });
    const [bad] = await tools.run([call('compose_music', { score: { bpm: 20 } })]);
    expect(bad.content).toMatch(/^Not composed\. Fix these and call compose_music again:\n[\s\S]*bpm must be/);
    expect(composeMusic).not.toHaveBeenCalled();
    const score = { bpm: 100, style: 'lofi', sections: [{ bars: 4, energy: 'low', chords: ['Dm7', 'G7'] }] };
    const [ok] = await tools.run([call('compose_music', { score })]);
    expect(composeMusic).toHaveBeenCalledWith(expect.objectContaining({ bpm: 100, style: 'lofi', ending: 'ring', hits: [] }));
    expect(ok.content).toContain('Composed 9.6 s of lofi at 100 BPM as media "g1".');
    const [absent] = await setup().tools.run([call('compose_music', { score })]);
    expect(absent.content).toBe('Composing music is not available here.');
  });
});
