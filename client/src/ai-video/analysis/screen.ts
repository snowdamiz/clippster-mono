import { join } from '@tauri-apps/api/path';
import { analyzeScreen, type ScreenActivity } from '../runtime/workspace';
import { isUsefulScreenActivity } from '../director/screenActivity';
import type { MediaItem } from '../types';
import { readJson, sourcesCacheDir, throwIfAborted, writeJson } from './shared';

/** Screen activity for one video, cached by content hash. */
async function cachedScreenActivity(item: MediaItem, signal?: AbortSignal): Promise<ScreenActivity | null> {
  const path = await join(await sourcesCacheDir(), `${item.contentHash}.screen.json`);
  const cached = await readJson<ScreenActivity>(path);
  if (cached) return cached;
  const activity = await analyzeScreen(item.path, { signal }).catch(() => null);
  if (activity) await writeJson(path, activity);
  return activity;
}

/**
 * Clicks, typing and scrolls for every video that looks like a screen recording. Free and local;
 * videos that aren't screen recordings are left out.
 */
export async function indexScreenActivity(
  media: MediaItem[],
  signal?: AbortSignal
): Promise<Record<string, ScreenActivity>> {
  const result: Record<string, ScreenActivity> = {};
  for (const item of media) {
    if (item.kind !== 'video' || item.generated) continue;
    throwIfAborted(signal);
    const activity = await cachedScreenActivity(item, signal);
    if (isUsefulScreenActivity(activity)) result[item.id] = activity;
  }
  return result;
}
