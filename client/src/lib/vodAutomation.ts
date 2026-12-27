import type { PlatformId } from '@/config/platforms';
import type { PlatformClip } from '@/stores/platform';

export interface VodRule {
  platform: PlatformId;
  channel: string;
  promptId: string | null;
  range: 'first' | 'last' | 'entire';
  minutes: number;
  stopAfterHours: number | null;
}

export function scanLimit(rule: VodRule): number | null {
  if (rule.range === 'entire' && rule.stopAfterHours === null) return null;
  const minutes = rule.range === 'entire' ? Number(rule.stopAfterHours) * 60 : rule.minutes;
  if (!Number.isSafeInteger(minutes * 60) || !Number.isInteger(minutes) || minutes < 1)
    throw new Error('Choose a positive duration in whole minutes.');
  return minutes;
}

export function scanWindow(rule: VodRule, duration: number) {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Cannot verify VOD duration.');
  const limit = scanLimit(rule);
  const length = limit === null ? duration : Math.min(duration, limit * 60);
  const startTime = rule.range === 'last' ? duration - length : 0;
  return { startTime, endTime: startTime + length, credits: Math.ceil(length / 60) };
}

export function newestVod(clips: PlatformClip[]) {
  // Provider lists are newest first. Never fall through to an older item on a duplicate.
  return clips.find(
    (v) => v.clipId && !v.isLive && v.clipType === 'COMPLETE' && (v.mp4Url || v.playlistUrl)
  );
}

export function vodKey(rule: VodRule, id: string) {
  return JSON.stringify([rule.platform, rule.channel, id]);
}
