import { useMosaic } from './useMosaic';
import { computed, ref, watch, onMounted, onUnmounted, shallowRef } from 'vue';
import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { useEditor } from '../composables/useEditor';
import type { VideoTrack, TimelineTrack } from '../types/timeline';
import {
  bounds,
  buildSequence,
  canRetainShots,
  switchAngle,
  type Sequence,
  type Cut,
  type Source,
} from './sequence';
import {
  direct,
  peaks,
  estimateOffset,
  timecodeOffsets,
  type Direction,
  type Signal,
} from './analysis';
import { MulticamEdit, NewMulticamScene } from './command';

export function useMulticam() {
  const { editor, version } = useEditor();
  const assets = computed(() => {
    void version.value;
    return editor.media.getAssets().filter((a) => a.type !== 'image' && Number(a.duration) > 0);
  });
  const track = computed(() => {
    void version.value;
    return editor.timeline
      .getTracks()
      .find((t): t is VideoTrack => t.type === 'video' && !!t.multicam);
  });
  const scene = computed(() => {
    void version.value;
    return editor.scenes.getActiveScene().id;
  });
  const selected = computed(() => {
    void version.value;
    const ids = new Set(editor.selection.getSelectedElements().map((e) => e.elementId));
    const sources = new Map<string, number>();
    for (const t of editor.timeline.getTracks())
      if (t.type === 'video') {
        for (const el of t.elements)
          if (
            el.type === 'video' &&
            ids.has(el.id) &&
            !el.reversed &&
            (!el.speed || el.speed === 1)
          ) {
            sources.set(el.mediaId, el.trimStart - el.startTime);
          }
      }
    return sources;
  });
  function useSelection(aligned: boolean) {
    draft.value = initial();
    for (const [id, start] of selected.value) {
      toggle(id);
      const camera = draft.value.angles.find((a) => a.id === id);
      if (camera && aligned) offset(camera, start);
    }
  }
  const scenes = computed(() => {
    void version.value;
    return editor.scenes.getScenes();
  });
  const newScene = computed(() => {
    void version.value;
    return !track.value && editor.timeline.getTracks().some((t) => t.elements.length);
  });
  async function switchScene(sceneId: string) {
    editor.playback.pause();
    editor.selection.clearSelection();
    await editor.scenes.switchToScene({ sceneId });
    editor.playback.seek({ time: 0 });
  }
  const initial = (): Sequence => ({
    angles: [],
    master: null,
    audioId: crypto.randomUUID(),
    fps: editor.project.getActive().settings.fps,
  });
  const draft = ref<Sequence>(initial());
  const message = ref(''),
    busy = ref(''),
    replace = ref(false),
    time = ref(0);
  const waveforms = ref<Record<string, number[]>>({});
  const options = ref<Direction>({
    mode: 'Podcast',
    minimum: 3,
    reactions: 45,
    follow: true,
    best: true,
  });
  const signals = shallowRef<Signal[][]>([]);
  const proposed = computed(() =>
    signals.value.length && range.value
      ? direct(
          draft.value.angles,
          signals.value,
          options.value,
          range.value.duration,
          draft.value.fps
        )
      : []
  );
  let job: AbortController | undefined;
  const snapshot = (): Sequence => JSON.parse(JSON.stringify(draft.value));
  const dirty = computed(
    () => JSON.stringify(track.value?.multicam) !== JSON.stringify(draft.value)
  );
  const range = computed(() => {
    try {
      return bounds(draft.value);
    } catch {
      return null;
    }
  });
  const active = computed(
    () =>
      track.value?.elements.find(
        (e) => e.startTime <= time.value && time.value < e.startTime + e.duration
      )?.mediaId
  );
  const retainsShots = computed(
    () => !!track.value && !!range.value && canRetainShots(track.value, draft.value)
  );
  const compatibleUrls = new Map<File, string>();
  const resolve = (id: string) => {
    const a = assets.value.find((a) => a.id === id);
    if (!a) throw Error('Camera missing. Relink it in Media.');
    const path = a.filePath || a.alreadyResolvedFilePath || '';
    if (a.videoDecodeFile) {
      const file = a.videoDecodeFile;
      if (!compatibleUrls.has(file)) compatibleUrls.set(file, URL.createObjectURL(file));
      return { path, url: compatibleUrls.get(file)! };
    }
    return {
      path,
      url: a.url?.startsWith('blob:') ? a.url : path ? convertFileSrc(path) : a.url || '',
    };
  };
  const url = (id: string) => {
    try {
      return resolve(id).url;
    } catch {
      return '';
    }
  };
  function reset() {
    job?.abort();
    draft.value = structuredClone(track.value?.multicam ?? initial());
    waveforms.value = {};
    message.value = '';
  }
  watch([scene, () => track.value?.multicam], reset, { immediate: true });
  const preview = useMosaic(
    draft,
    () => track.value?.multicam,
    (id) => resolve(id).path,
    time
  );
  watch(
    () => JSON.stringify([range.value, draft.value.angles.map((a) => [a.id, a.offset, a.micId])]),
    () => (signals.value = [])
  );
  function toggle(id: string) {
    const s = draft.value,
      i = s.angles.findIndex((a) => a.id === id);
    if (i >= 0) {
      s.angles.splice(i, 1);
      if (s.master?.id === id) s.master = null;
      return;
    }
    const a = assets.value.find((a) => a.id === id);
    if (!a || s.angles.length >= 16) return;
    s.angles.push({
      id,
      name: a.name,
      duration: a.duration!,
      offset: 0,
      role: 'Speaker',
      priority: 0,
    });
    if (s.angles.length === 1) s.master = { ...s.angles[0] };
  }
  function master(id: string) {
    const a = assets.value.find((a) => a.id === id);
    draft.value.master = a
      ? {
          id,
          name: a.name,
          duration: a.duration!,
          offset: draft.value.angles.find((c) => c.id === id)?.offset ?? 0,
        }
      : null;
  }
  function offset(a: Source, value: number) {
    if (!Number.isFinite(value)) return;
    a.offset = value;
    const m = draft.value.master;
    if (m?.id === a.id) m.offset = value;
  }
  async function run(fn: (signal: AbortSignal) => Promise<void>) {
    if (busy.value) return;
    const controller = new AbortController();
    job = controller;
    message.value = '';
    busy.value = 'Preparing…';
    try {
      await fn(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) message.value = String(e);
    } finally {
      busy.value = '';
      job = undefined;
    }
  }
  function commit(tracks: TimelineTrack[]) {
    editor.command.execute({ command: new MulticamEdit(editor, tracks) });
  }
  function create(cuts?: Cut[]) {
    return run(async (signal) => {
      const s = snapshot();
      for (const angle of s.angles) resolve(angle.id);
      const original = editor.timeline.getTracks();
      const transitions = editor.scenes.getActiveScene().transitions;
      const replacing = !!track.value && (!!cuts || !retainsShots.value);
      if (
        replacing &&
        transitions?.some((t) => track.value?.elements.some((e) => e.id === t.targetElementId))
      )
        throw Error('Remove multicam transitions before rebuilding.');
      if (
        replacing &&
        !window.confirm(
          'Replace the multicam video and master audio edits? Other tracks will stay in place.'
        )
      )
        return;
      const separate = newScene.value;
      const tracks = buildSequence(separate ? [] : original, s, cuts);
      const program = tracks.find((t): t is VideoTrack => t.type === 'video' && !!t.multicam)!;
      const ids = new Set(program.elements.map((e) => e.mediaId));
      if (s.master) ids.add(s.master.id);
      editor.playback.pause();
      busy.value = 'Loading sources…';
      await editor.media.withHydratedAssets(ids, signal, () => {
        if (editor.timeline.getTracks() !== original) throw Error('Timeline changed. Try again.');
        if (separate) editor.command.execute({ command: new NewMulticamScene(editor, tracks) });
        else commit(tracks);
        editor.selection.clearSelection();
        editor.playback.seek({
          time: !replacing && track.value && !separate ? editor.playback.getCurrentTime() : 0,
        });
        signals.value = [];
      });
    });
  }
  function cut(id: string) {
    try {
      if (!track.value || dirty.value || busy.value) return;
      const current = track.value;
      const next = switchAngle(current, editor.playback.getCurrentTime(), id, replace.value);
      if (next === current) return;
      const apply = () => {
        if (track.value !== current) throw Error('Timeline changed. Try again.');
        commit(editor.timeline.getTracks().map((t) => (t === current ? next : t)));
      };
      const asset = assets.value.find((a) => a.id === id);
      if (!asset) throw Error('Camera missing.');
      if (asset.isHydrated === false)
        return run((signal) => editor.media.withHydratedAssets(new Set([id]), signal, apply));
      apply();
      message.value = '';
    } catch (e) {
      message.value = String(e);
    }
  }
  function timecode() {
    return run(async (signal) => {
      const angles = draft.value.angles;
      const times: [string, string][] = [];
      for (const a of angles) {
        busy.value = 'Reading timecode · ' + a.name;
        signal.throwIfAborted();
        times.push(
          await invoke<[string, string]>('multicam_timecode', { path: resolve(a.id).path })
        );
      }
      signal.throwIfAborted();
      const reference = angles[0].offset;
      const offsets = timecodeOffsets(times);
      angles.forEach((a, i) => offset(a, reference + offsets[i]));
      message.value = 'Timecodes aligned. Review the offsets.';
    });
  }
  function sync() {
    return run(async (signal) => {
      const s = draft.value,
        first = s.angles[0];
      const misses: string[] = [],
        changes = new Map<string, number>();
      const sources: Source[] = [...s.angles];
      if (s.master && !sources.some((a) => a.id === s.master?.id)) sources.push(s.master);
      const anchor = Math.max(...sources.map((a) => -a.offset));
      const warnings: string[] = [];
      let ref: number[] = [];
      for (const a of sources) {
        busy.value = 'Matching ' + a.name;
        try {
          const start = anchor + a.offset;
          const data = await peaks(
            resolve(a.id).path,
            start,
            Math.min(180, a.duration - start),
            100,
            signal
          );
          signal.throwIfAborted();
          waveforms.value[a.id] = Array.from({ length: 80 }, (_, i) =>
            Math.max(
              0,
              ...data.slice(
                Math.floor((i * data.length) / 80),
                Math.floor(((i + 1) * data.length) / 80)
              )
            )
          );
          if (a === first) {
            ref = data;
            continue;
          }
          const lag = estimateOffset(ref, data);
          if (lag === null) {
            misses.push(a.name);
            continue;
          }
          // Compare an independent window near the end of a long take.
          // A fixed offset cannot compensate for different recording clocks.
          const referenceStart = anchor + first.offset;
          const overlap = Math.min(first.duration - referenceStart, a.duration - start - lag);
          if (overlap > 240) {
            const tail = overlap - 60;
            const refEnd = await peaks(
              resolve(first.id).path,
              referenceStart + tail,
              60,
              100,
              signal
            );
            const sourceEnd = await peaks(resolve(a.id).path, start + lag + tail, 60, 100, signal);
            const drift = estimateOffset(refEnd, sourceEnd);
            if (drift === null) warnings.push(a.name + ' · could not verify end sync');
            else if (Math.abs(drift) > 1 / s.fps)
              warnings.push(a.name + ' · end drift ' + Math.round(drift * s.fps) + ' frames');
          }
          changes.set(a.id, a.offset + lag);
        } catch (e) {
          if (a === first || signal.aborted) throw e;
          misses.push(a.name);
        }
      }
      signal.throwIfAborted();
      for (const a of sources) if (changes.has(a.id)) offset(a, changes.get(a.id)!);
      message.value =
        misses.length || warnings.length
          ? 'Check manually: ' + [...misses, ...warnings].join(', ')
          : 'Waveforms matched. Review offsets before applying.';
    });
  }
  function analyze() {
    return run(async (signal) => {
      const s = snapshot();
      editor.playback.pause();
      const { measure } = await import('./vision');
      const samples = await measure(s, resolve, signal, (m) => (busy.value = m));
      signal.throwIfAborted();
      signals.value = samples;
    });
  }
  function key(e: KeyboardEvent) {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.repeat ||
      dirty.value ||
      busy.value ||
      !/^Digit[1-9]$/.test(e.code)
    )
      return;
    if (
      (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable=true]') ||
      document.querySelector('[role=dialog]')
    )
      return;
    const a = draft.value.angles[Number(e.code.slice(-1)) - 1 + (e.shiftKey ? 9 : 0)];
    if (a) {
      e.preventDefault();
      e.stopImmediatePropagation();
      cut(a.id);
    }
  }
  const tick = () => (time.value = editor.playback.getCurrentTime());
  let stop: () => void;
  onMounted(() => {
    tick();
    stop = editor.playback.subscribe(tick);
    window.addEventListener('keydown', key, true);
  });
  onUnmounted(() => {
    for (const url of compatibleUrls.values()) URL.revokeObjectURL(url);
    stop?.();
    job?.abort();
    window.removeEventListener('keydown', key, true);
  });
  return {
    retainsShots,
    selected,
    useSelection,
    scene,
    scenes,
    newScene,
    switchScene,
    assets,
    draft,
    active,
    track,
    range,
    dirty,
    message,
    replace,
    ...preview,
    busy,
    options,
    proposed,
    waveforms,
    url,
    toggle,
    offset,
    master,
    create,
    cut,
    reset,
    sync,
    timecode,
    analyze,
    cancel: () => job?.abort(),
  };
}
