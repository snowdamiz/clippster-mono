import { expect, it, describe, vi } from 'vitest';
import { bounds, buildSequence, switchAngle, type Sequence } from './sequence';
import { estimateOffset, direct, type Direction } from './analysis';
import type { VideoTrack, AudioTrack } from '../types/timeline';
import { MulticamEdit } from './command';
import type { EditorCore } from '../core';
const setup = (count = 4): Sequence => ({
  angles: Array.from({ length: count }, (_, i) => ({
    id: String(i),
    name: 'cam' + i,
    duration: 30,
    offset: i === 1 ? -2 : 0,
    role: 'Speaker',
    priority: 0,
  })),
  master: { id: '0', name: 'mix', duration: 25, offset: 0 },
  audioId: 'master',
  fps: 30,
});
describe('multicam', () => {
  it.each([2, 3, 4, 6, 8, 9, 12, 15, 16])(
    'builds %i angles with continuous audio and source trims',
    (count) => {
      const s = setup(count);
      expect(bounds(s)).toEqual({ origin: 2, duration: 23 });
      const [v, a] = buildSequence([], s) as [VideoTrack, AudioTrack];
      const track = switchAngle(v, 4.01, '1');
      expect(track.elements.map((e) => [e.startTime, e.duration, e.trimStart, e.trimEnd])).toEqual([
        [0, 4, 2, 24],
        [4, 19, 4, 7],
      ]);
      expect(track.elements.every((e) => e.type === 'video' && e.muted)).toBe(true);
      expect(a.elements[0]).toMatchObject({ trimStart: 2, duration: 23, muted: false });
      expect(v.elements.length).toBe(1);
      expect(JSON.parse(JSON.stringify(track)).multicam).toEqual(s);
    }
  );
  it('replaces an angle without adding a split', () => {
    const [t] = buildSequence([], setup()) as VideoTrack[];
    const replaced = switchAngle(t, 5, '1', true);
    expect(replaced.elements).toHaveLength(1);
    expect(replaced.elements[0]).toMatchObject({
      id: t.elements[0].id,
      mediaId: '1',
      trimStart: 0,
    });
    expect(switchAngle(replaced, 2, '1')).toBe(replaced);
    expect(() => switchAngle(t, 23, '1')).toThrow();
  });
  it('handles follow-audio mode and protects unrelated edits', () => {
    const s = setup();
    s.master = null;
    const tracks = buildSequence([], s);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].elements[0]).toMatchObject({ muted: false });
    expect(() =>
      buildSequence([{ ...(tracks[0] as VideoTrack), multicam: undefined }], s)
    ).toThrow();
  });
  it('refuses duplicate, missing, non-overlapping and excessive angles', () => {
    for (const n of [0, 1, 17]) expect(() => bounds(setup(n))).toThrow();
    const s = setup();
    s.angles[0].offset = 40;
    expect(() => bounds(s)).toThrow();
    const dupe = setup();
    dupe.angles[1].id = '0';
    expect(() => bounds(dupe)).toThrow();
  });
  it('supports undo and redo', () => {
    const tracks = buildSequence([], setup());
    let current: typeof tracks = [];
    const editor = {
      scenes: { getActiveScene: () => ({ id: 'scene' }) },
      timeline: {
        getTracks: () => current,
        updateTracks: (next: typeof tracks) => (current = next),
      },
    } as unknown as EditorCore;
    const command = new MulticamEdit(editor, tracks);
    command.execute();
    expect(current).toBe(tracks);
    command.undo();
    expect(current).toEqual([]);
    command.redo();
    expect(current).toBe(tracks);
  });
  it('matches a delayed signal in either direction despite gain changes', () => {
    const signal = Array.from(
      { length: 2500 },
      (_, i) => Math.sin(i * 0.003 * i) ** 2 * (0.5 + 0.4 * Math.sin(i * 0.047))
    );
    const delayed = [...Array(137).fill(0), ...signal.map((x) => x * 0.45)];
    expect(estimateOffset(signal, delayed)).toBe(1.37);
    expect(estimateOffset(delayed, signal)).toBe(-1.37);
    expect(estimateOffset(signal, Array(2500).fill(0))).toBeNull();
    expect(
      estimateOffset(
        signal,
        signal.map((_, i) => i % 2)
      )
    ).toBeNull();
  });
  it('enforces minimum shot length and reacts to isolated microphones', () => {
    const options: Direction = {
      mode: 'Podcast',
      minimum: 2,
      reactions: 0,
      best: true,
      follow: true,
    };
    const signals = [0, 1].map((k) =>
      Array.from({ length: 20 }, (_, i) => ({
        level: i < 3 ? 1 - k : k,
        face: 1,
        motion: 0,
        reaction: 0,
      }))
    );
    expect(direct(setup(2).angles, signals, options, 10, 30)).toEqual([
      { time: 0, id: '0' },
      { time: 2, id: '1' },
    ]);
  });
});

it('converts regular and drop-frame source timecodes', async () => {
  const { timecodeSeconds, timecodeOffsets } = await import('./analysis');
  expect(
    timecodeOffsets([
      ['23:59:59:15', '30/1'],
      ['00:00:00:00', '30/1'],
    ])
  ).toEqual([0, -0.5]);
  expect(() => timecodeSeconds(['00:01:00;00', '30000/1001'])).toThrow();
  expect(timecodeSeconds(['00:00:01:12', '24/1'])).toBe(1.5);
  expect(timecodeSeconds(['01:00:00;00', '30000/1001'])).toBeCloseTo(3600, 2);
  expect(() => timecodeSeconds(['00:00:00;01', '25/1'])).toThrow();
  expect(() => timecodeSeconds(['00:00:00:30', '30/1'])).toThrow();
});

it('keeps a two-hour sequence gapless through 2,400 cuts and native export routing', async () => {
  const { canUseFastVideoExport } = await import('../renderer/export-routing');
  const s = setup(16);
  s.angles.forEach((a) => (a.duration = 7202));
  s.master!.duration = 7202;
  const cuts = Array.from({ length: 2400 }, (_, i) => ({ time: i * 3, id: String(i % 16) }));
  const tracks = buildSequence([], s, cuts);
  expect(tracks[0].elements.reduce((sum, el) => sum + el.duration, 0)).toBe(7200);
  expect(tracks[1].elements).toHaveLength(1);
  expect(
    canUseFastVideoExport({
      tracks,
      sceneTransitions: [],
      canvasSourceFraming: null,
      background: { type: 'color', color: '#000000' },
    })
  ).toBe(true);
});
it('preserves framing and opacity across a cut and rejects locked edits', () => {
  const [v] = buildSequence([], setup()) as VideoTrack[];
  v.elements[0].opacity = 0.5;
  v.elements[0].transform.scale = 1.3;
  const next = switchAngle(v, 6, '1');
  expect(next.elements[1]).toMatchObject({ opacity: 0.5, transform: { scale: 1.3 } });
  expect(() => switchAngle({ ...v, locked: true }, 6, '1')).toThrow();
  v.elements[0].locked = true;
  expect(() => switchAngle(v, 6, '1')).toThrow();
});
it('uses face reactions as cutaways and returns to gameplay', () => {
  const s = setup(2);
  s.angles[0].role = 'Gameplay';
  s.angles[1].role = 'Facecam';
  const signals = s.angles.map((_, k) =>
    Array.from({ length: 14 }, (_, i) => ({
      face: k,
      level: 0,
      reaction: k && i === 4 ? 1 : 0,
      motion: 0,
    }))
  );
  const options: Direction = {
    mode: 'Gaming',
    minimum: 2,
    follow: true,
    reactions: 60,
    best: true,
  };
  expect(direct(s.angles, signals, options, 7, 30).map((c) => c.id)).toEqual(['0', '1', '0']);
  expect(direct(s.angles, signals, { ...options, reactions: 0 }, 7, 30)).toHaveLength(1);
});

it('round trips camera metadata and cuts through the desktop project serializer', async () => {
  const { serializeProject, deserializeProject } = await import('../storage/tauri-storage-adapter');
  const s = setup(16);
  const tracks = buildSequence([], s, [
    { time: 0, id: '3' },
    { time: 5, id: '15' },
  ]);
  const stamps = { createdAt: new Date(), updatedAt: new Date() };
  const project = serializeProject({
    metadata: { id: 'project', name: 'Test', duration: 23, ...stamps },
    scenes: [{ id: 'main', name: 'main', isMain: true, tracks, bookmarks: [], ...stamps }],
    currentSceneId: 'main',
    settings: {
      fps: 30,
      canvasSize: { width: 1920, height: 1080 },
      background: { type: 'color', color: '#000000' },
    },
    version: 1,
  });
  const loaded = deserializeProject(JSON.parse(JSON.stringify(project)));
  expect(loaded.scenes[0].tracks).toEqual(tracks);
  expect(switchAngle(loaded.scenes[0].tracks[0] as VideoTrack, 7, '0').elements).toHaveLength(3);
});

it('keeps current cuts, effects and master mix when adding a camera', () => {
  const s = setup(3);
  const tracks = buildSequence([], s, [
    { time: 0, id: '0' },
    { time: 8, id: '1' },
  ]);
  const video = tracks[0] as VideoTrack;
  video.elements[1].opacity = 0.7;
  const expanded = buildSequence(tracks, setup(4));
  expect(expanded[0].elements).toEqual(video.elements);
  expect(expanded[1]).toBe(tracks[1]);
});

it('exports camera originals and continuous master trims for a range across a cut, respecting track mute', async () => {
  vi.doMock('../composables/useBrandingConfig', () => ({}));
  vi.doMock('@/services/database/watermarks', () => ({}));
  vi.doMock('@/services/database/intro-outros', () => ({}));
  const { RendererManager } = await import('../core/managers/renderer-manager');
  const renderer = new RendererManager({
    project: { getCoverTimestamp: () => undefined },
    scenes: { getActiveScene: () => ({ transitions: [] }) },
  } as unknown as EditorCore);
  const s = setup(2);
  const tracks = buildSequence([], s, [
    { time: 0, id: '0' },
    { time: 6, id: '1' },
  ]);
  const args = {
    tracks,
    mediaAssets: s.angles.map((a) => ({
      id: a.id,
      name: a.name,
      type: 'video' as const,
      filePath: 'C:/media/' + a.id + '.mp4',
      file: new File([], a.name),
    })),
    outputPath: 'final.mp4',
    duration: 4,
    timeRange: { startTime: 4, endTime: 8 },
    fps: 30,
    canvasSize: { width: 1920, height: 1080 },
    textOverlays: [],
    stickerOverlays: [],
    captionOverlays: [],
    brandingExport: {
      watermark: null,
      overlays: null,
      introPath: null,
      introDuration: null,
      outroPath: null,
      outroDuration: null,
    },
  };
  const config = renderer['buildExportConfig'](args);
  expect(config.video_sources).toMatchObject([
    { source_path: 'C:/media/0.mp4', start_time: 0, end_time: 2, trim_start: 6, is_muted: true },
    { source_path: 'C:/media/1.mp4', start_time: 2, end_time: 4, trim_start: 6, is_muted: true },
  ]);
  expect(config.audio_tracks).toMatchObject([
    { file_path: 'C:/media/0.mp4', trim_start: 6, start_time: 0, end_time: 4, is_muted: false },
  ]);
  (tracks[1] as AudioTrack).muted = true;
  expect(renderer['buildExportConfig'](args).audio_tracks[0].is_muted).toBe(true);
});
