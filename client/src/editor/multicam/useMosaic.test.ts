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
  const preview = scope.run(() =>
    useMosaic(
      s,
      () => saved.value,
      (id) => 'video' + id
    )
  )!;
  return { s, saved, preview };
}
it('waits for committed geometry, ignores cuts and switches back on failure', async () => {
  const { s, saved, preview } = setup(5);
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).not.toHaveBeenCalled();
  saved.value = s.value;
  await vi.advanceTimersByTimeAsync(500);
  expect(preview.state.value).toBe('loading');
  preview.state.value = 'ready';
  saved.value = { ...s.value, audioId: 'other' };
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(1);
  preview.failed();
  expect(preview.proxy.value).toBe('');
  await preview.mosaic();
  expect(preview.proxy.value).toBe('preview');
  s.value.angles[0].offset = 1;
  await vi.advanceTimersByTimeAsync(500);
  expect(invoke).toHaveBeenCalledTimes(3);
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
  expect(preview.proxy.value).toBe('');
});
