import { computed, ref, watch, onScopeDispose, type Ref } from 'vue';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { bounds, type Sequence } from './sequence';

const preference = 'editor.multicam.autoPreview';
const seconds = 6;
type Part = { start: number; url: string; ready: boolean; failed: boolean };

export function useMosaic(
  draft: Ref<Sequence>,
  saved: () => Sequence | undefined,
  path: (id: string) => string,
  time: Ref<number>
) {
  const automatic = ref(localStorage.getItem(preference) !== 'off');
  const manual = ref(false);
  const parts = ref<Part[]>([]);
  function geometry(s?: Sequence) {
    if (!s) return '';
    try {
      const { origin, duration } = bounds(s);
      const angles = s.angles.map((a) => ({ path: path(a.id), start: origin + a.offset }));
      return angles.every((a) => a.path) ? JSON.stringify({ angles, duration, fps: s.fps }) : '';
    } catch {
      return '';
    }
  }
  const current = computed(() => geometry(draft.value));
  const committed = computed(() => geometry(saved()));
  const enabled = computed(
    () =>
      !!current.value &&
      (manual.value ||
        (automatic.value && draft.value.angles.length > 4 && current.value === committed.value))
  );
  const start = computed(() => Math.max(0, Math.floor(time.value / seconds) * seconds));
  const activePart = computed(() => parts.value.find((p) => p.start === start.value));
  const state = computed(() => {
    const p = activePart.value;
    if (!p) return 'direct';
    if (p.failed) return 'failed';
    return p.ready ? 'ready' : p.url ? 'loading' : 'building';
  });
  let job: { id: string; part: Part } | undefined;
  function cancel() {
    if (!job) return;
    const jobId = job.id;
    job = undefined;
    void invoke('cancel_multicam_proxy', { jobId }).catch(console.warn);
  }
  function clear() {
    cancel();
    parts.value = [];
  }
  onScopeDispose(clear);
  watch(automatic, (value) => {
    localStorage.setItem(preference, value ? 'on' : 'off');
    manual.value = false;
    if (!value) clear();
  });
  watch(current, () => {
    manual.value = false;
    clear();
  });
  async function fill() {
    if (job || !enabled.value) return;
    const part = parts.value.find((p) => !p.url && !p.failed);
    if (!part) return;
    const s = draft.value;
    const { origin, duration } = bounds(s);
    const id = crypto.randomUUID();
    job = { id, part };
    try {
      const file = await invoke<string>('generate_multicam_proxy', {
        jobId: id,
        duration: Math.min(seconds, duration - part.start),
        fps: Math.min(s.fps, 30),
        angles: s.angles.map((a) => ({ path: path(a.id), start: origin + a.offset + part.start })),
      });
      if (job?.id !== id) return;
      part.url = convertFileSrc(file);
    } catch {
      if (job?.id === id) part.failed = true;
    } finally {
      if (job?.id === id) {
        job = undefined;
        if (!part.failed) void fill();
      }
    }
  }
  // Retain the preloaded monitor across a boundary. Scrubs discard obsolete work.
  function schedule() {
    if (!enabled.value) return clear();
    const { duration } = bounds(draft.value);
    const positions = [start.value, start.value + seconds].filter((t) => t < duration);
    parts.value = positions.map(
      (t) =>
        parts.value.find((p) => p.start === t) ?? { start: t, url: '', ready: false, failed: false }
    );
    if (job && job.part !== parts.value[0] && !parts.value[0]?.url) cancel();
  }
  watch(
    [current, enabled, start],
    (_, __, cleanup) => {
      schedule();
      if (!enabled.value) return;
      const timer = setTimeout(fill, 180);
      cleanup(() => clearTimeout(timer));
    },
    { immediate: true }
  );
  function mosaic() {
    manual.value = true;
    schedule();
    if (activePart.value) activePart.value.failed = false;
    return fill();
  }
  function failed(part: Part) {
    part.failed = true;
    part.url = '';
    part.ready = false;
  }
  const monitors = computed(() => parts.value.filter((p) => p.url));
  return { automatic, state, monitors, activePart, mosaic, failed };
}
