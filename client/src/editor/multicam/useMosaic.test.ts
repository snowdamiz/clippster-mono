import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { effectScope, ref, nextTick } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { useMosaic } from './useMosaic';
import type { Sequence } from './sequence';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
  convertFileSrc: (path: string) => path,
}));
let scope = effectScope();
beforeEach(() => {
  scope = effectScope();
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
  vi.mocked(invoke).mockReset().mockResolvedValue('preview');
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function setup(count: number) {
  const s = ref<Sequence>({
    fps: 30,
    master: null,
    audioId: 'audio',
    angles: Array.from({ length: count }, (_, i) => ({
      id: String(i),
      name: 'camera',
      offset: 0,
      duration: 20,
      role: 'Wide',
      priority: 1,
    })),
  });
  const saved = ref<Sequence>();
  const time = ref(0);
  const preview = scope.run(() =>
    useMosaic(
      s,
      () => saved.value,
      (id) => 'video' + id,
      time
    )
  )!;
  return { s, saved, preview, time };
}
it('waits for committed geometry, ignores cuts and switches back on failure', async () => {
  const { s, saved, preview } = setup(5);
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).not.toHaveBeenCalled();
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(500);
  expect(preview.state.value).toBe('loading');
  preview.activePart.value!.ready = true;
  saved.value = { ...s.value, audioId: 'other' };
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(2);
  preview.failed(preview.activePart.value!);
  expect(preview.activePart.value?.url ?? '').toBe('');
  await preview.mosaic();
  expect(preview.activePart.value?.url ?? '').toBe('preview');
  s.value.angles[0].offset = 1;
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(5);
});
it('leaves 4 cameras on direct playback', async () => {
  const { s, saved } = setup(4);
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).not.toHaveBeenCalled();
});
it('shares a pending build and ignores cancelled completions', async () => {
  let finish!: (value: string) => void;
  vi.mocked(invoke).mockReturnValueOnce(
    new Promise<string>((resolve) => {
      finish = resolve;
    })
  );
  const { s, saved, preview } = setup(16);
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(500);
  const duplicate = preview.mosaic();
  expect(invoke).toHaveBeenCalledTimes(1);
  preview.automatic.value = false;
  await nextTick();
  expect(invoke).toHaveBeenLastCalledWith('cancel_multicam_proxy', { jobId: expect.any(String) });
  finish('obsolete');
  await duplicate;
  expect(preview.state.value).toBe('direct');
  expect(preview.activePart.value?.url ?? '').toBe('');
});
it('prefetches only one section, promotes it without reloading and jumps directly to distant VOD footage', async () => {
  const { s, saved, preview, time } = setup(16);
  for (const a of s.value.angles) a.duration = 10802;
  s.value.angles[0].offset = 1;
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(30000);
  expect(invoke).toHaveBeenCalledTimes(2);
  const next = preview.monitors.value[1];
  next.ready = true;
  time.value = 6;
  await nextTick();
  expect(preview.activePart.value).toBe(next);
  expect(preview.state.value).toBe('ready');
  time.value = 8100;
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(4);
  const request = vi.mocked(invoke).mock.calls[2][1] as {
    angles: { start: number }[];
    duration: number;
  };
  expect(request.duration).toBe(6);
  expect(request.angles.map((a) => a.start)).toEqual([8101, ...Array(15).fill(8100)]);
  time.value = 10800;
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(5);
  expect(invoke).toHaveBeenLastCalledWith(
    'generate_multicam_proxy',
    expect.objectContaining({ duration: 1 })
  );
});
it('cancels obsolete work on seek and ignores a late result', async () => {
  let finish!: (value: string) => void;
  vi.mocked(invoke).mockReturnValueOnce(
    new Promise<string>((resolve) => {
      finish = resolve;
    })
  );
  const { saved, s, time, preview } = setup(8);
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(500);
  time.value = 13;
  await vi.advanceTimersByTimeAsync(500);
  finish('obsolete');
  await nextTick();
  expect(invoke).toHaveBeenNthCalledWith(2, 'cancel_multicam_proxy', expect.anything());
  expect(preview.activePart.value?.url).toBe('preview');
});
