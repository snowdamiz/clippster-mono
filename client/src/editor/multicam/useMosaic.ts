import { computed, ref, watch, type Ref } from 'vue';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { bounds, type Sequence } from './sequence';

const preference = 'editor.multicam.autoPreview';
const pending = new Map<string, { id: string; result: Promise<string> }>();

function request(key: string) {
  const existing = pending.get(key);
  if (existing) return existing.result;
  const id = crypto.randomUUID();
  const result = invoke<string>('generate_multicam_proxy', { ...JSON.parse(key), jobId: id })
    .then((path) => convertFileSrc(path))
    .finally(() => {
      if (pending.get(key)?.id === id) pending.delete(key);
    });
  pending.set(key, { id, result });
  return result;
}

function cancel(key?: string) {
  if (!key) return;
  const job = pending.get(key);
  if (!job) return;
  pending.delete(key);
  void invoke('cancel_multicam_proxy', { jobId: job.id }).catch(console.warn);
}

export function useMosaic(
  draft: Ref<Sequence>,
  saved: () => Sequence | undefined,
  path: (id: string) => string
) {
  const automatic = ref(localStorage.getItem(preference) !== 'off');
  const state = ref<'direct' | 'building' | 'loading' | 'ready' | 'failed'>('direct');
  const proxy = ref('');
  function key(s?: Sequence) {
    if (!s) return '';
    try {
      const { origin, duration } = bounds(s);
      const angles = s.angles.map((a) => ({ path: path(a.id), start: origin + a.offset }));
      return angles.every((a) => a.path) ? JSON.stringify({ angles, duration, fps: s.fps }) : '';
    } catch {
      return '';
    }
  }
  const current = computed(() => key(draft.value));
  const committed = computed(() => key(saved()));
  let generation = 0;
  function clear() {
    generation++;
    state.value = 'direct';
    proxy.value = '';
  }
  function failed() {
    state.value = 'failed';
    proxy.value = '';
  }
  async function mosaic() {
    const token = ++generation;
    if (!current.value) return failed();
    state.value = 'building';
    try {
      const url = await request(current.value);
      if (token !== generation) return;
      proxy.value = url;
      state.value = 'loading';
    } catch {
      if (token === generation) failed();
    }
  }
  // A cut or audio change leaves the preview inputs unchanged.
  watch(
    [current, committed, automatic],
    ([key, savedKey, enabled], [oldKey, oldSaved, wasEnabled], cleanup) => {
      if (enabled !== wasEnabled && wasEnabled !== undefined) {
        localStorage.setItem(preference, enabled ? 'on' : 'off');
        if (!enabled) {
          cancel(oldKey);
          cancel(oldSaved);
          clear();
          return;
        }
      }
      if (oldSaved && oldSaved !== savedKey) cancel(oldSaved);
      if (key !== oldKey) clear();
      if (
        enabled &&
        key &&
        key === savedKey &&
        draft.value.angles.length > 4 &&
        state.value === 'direct'
      ) {
        const timer = setTimeout(mosaic, 250);
        cleanup(() => clearTimeout(timer));
      }
    },
    { immediate: true }
  );
  return { automatic, state, proxy, mosaic, failed };
}
