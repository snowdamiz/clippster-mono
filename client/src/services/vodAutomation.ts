import { useClipDetectionTracking } from '@/composables/useClipDetectionTracking';
import { checkYouTubeLivestream } from '@/services/youtube';
import { reactive, ref, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useVodAutomationSearch } from '@/stores/platform';
import { useDownloads } from '@/composables/useDownloads';
import { useChunkedClipDetection } from '@/composables/useChunkedClipDetection';
import { useCreditBalance } from '@/composables/useCreditBalance';
import { useToast } from '@/composables/useToast';
import {
  getCurrentUserId,
  getCreatorProfile,
  getAllPrompts,
  getRawVideosByProjectId,
} from '@/services/database';
import { checkTwitchLivestream } from '@/services/twitch';
import { checkKickLivestream } from '@/services/kick';
import { getUserAssignedCreatorProfiles } from '@/services/organizationProfilesApi';
import { newestVod, scanWindow, vodKey, type VodRule } from '@/lib/vodAutomation';

interface Entry {
  rule: VodRule;
  paused: boolean;
  seen: string[];
  downloaded: string[];
  pending?: { download: string; project: string; clipId: string };
  error?: string;
}
export const automations = ref<Record<string, Entry>>({});
export const activity = reactive<Record<string, string>>({});
const due = new Map<string, number>();
let account: number | null = null;
let busy = false;
const storageKey = () => 'vod-automation:' + account;
const current = () =>
  account !== null &&
  Number(getCurrentUserId()) === account &&
  useAuthStore().isAuthenticated &&
  Number(useAuthStore().user?.id) === account;

function persist() {
  if (!current()) throw new Error('Account changed.');
  localStorage.setItem(storageKey(), JSON.stringify(automations.value));
}

async function catalog(rule: VodRule) {
  const search = useVodAutomationSearch();
  search.setActivePlatform(rule.platform);
  const result = await search.searchClips(rule.channel, 20, 'streams', true);
  if (!result.success) throw new Error(result.error || 'Could not check for new VODs.');
  return result.clips ?? [];
}

export async function configure(id: string, rule: VodRule, includeLatest: boolean) {
  const owner = account;
  if (!current()) throw new Error('Sign in to enable VOD automation.');
  const previous = automations.value[id];
  const seen = previous?.seen.slice() ?? [];
  const changed =
    previous?.rule.channel !== rule.channel || previous.rule.platform !== rule.platform;
  if (changed || includeLatest) {
    const clips = await catalog(rule);
    const selected = includeLatest ? newestVod(clips) : undefined;
    if (selected && previous?.downloaded.includes(vodKey(rule, selected.clipId)))
      throw new Error('Latest VOD already handled. Turn off Download now to continue.');
    if (selected) {
      const index = seen.indexOf(vodKey(rule, selected.clipId));
      if (index >= 0) seen.splice(index, 1);
    }
    for (const clip of clips) {
      if (clip.isLive || clip === selected) continue;
      const key = vodKey(rule, clip.clipId);
      if (!seen.includes(key)) seen.push(key);
    }
  }
  if (!current() || account !== owner || previous !== automations.value[id])
    throw new Error('Settings changed. Reopen automation.');
  automations.value[id] = {
    rule,
    paused: false,
    seen,
    downloaded: previous?.downloaded ?? [],
    pending: !changed && rule.promptId === previous?.rule.promptId ? previous?.pending : undefined,
  };
  persist();
  due.delete(id);
  void tick();
}

export function toggleAutomation(id: string) {
  const entry = automations.value[id];
  if (!entry || !current()) return;
  entry.paused = !entry.paused;
  if (entry.paused) entry.pending = undefined;
  persist();
  due.delete(id);
  void tick();
}

async function profileFor(id: string, rule: VodRule) {
  const matches = (link: { platform: string; platform_id: string }) =>
    link.platform.toLowerCase() === rule.platform.toLowerCase() &&
    link.platform_id === rule.channel;
  if (id.startsWith('org-')) {
    const result = await getUserAssignedCreatorProfiles();
    if (!result.success) throw new Error('Unable to check assigned profiles.');
    const profile = result.profiles.find((p) => 'org-' + p.id === id);
    return profile && !profile.disabled && profile.platform_links.some(matches) ? profile : null;
  }
  const profile = await getCreatorProfile(id);
  return profile &&
    !profile.disabled &&
    (profile.user_id == null || Number(profile.user_id) === account) &&
    profile.platform_links.some(matches)
    ? profile
    : null;
}

async function processEntry(id: string, entry: Entry) {
  const { rule, pending } = entry;
  const active = () => current() && automations.value[id] === entry && !entry.paused;
  const downloads = useDownloads();
  if (pending) {
    await downloads.initialize();
    const download = downloads.getDownload(pending.download);
    if (download && !download.result && download.progress.status !== 'Interrupted') return;
    if (
      download?.result?.success &&
      !download.rawVideoId &&
      download.progress.status !== 'Interrupted'
    )
      return;
  }
  const profile = await profileFor(id, rule);
  if (!active()) return;
  if (!profile) {
    entry.paused = true;
    entry.pending = undefined;
    persist();
    return;
  }
  if (pending) {
    const video = (await getRawVideosByProjectId(pending.project)).find(
      (v) => v.source_clip_id === pending.clipId
    );
    if (!active() || entry.pending !== pending) return;
    // Claim the job before any billable calls. Never replay an uncertain charge after restart.
    entry.pending = undefined;
    persist();
    if (!video) throw new Error('VOD download did not complete. Check Downloads.');
    if (!rule.promptId) return;
    if (!video.duration) throw new Error('Cannot verify VOD duration. Detection skipped.');
    const scan = scanWindow(rule, video.duration);
    const prompt = (await getAllPrompts()).find((p) => p.id === rule.promptId);
    if (!prompt?.content.trim()) throw new Error('Choose a new detection prompt.');
    const balance = useCreditBalance();
    if (!(await balance.fetchBalance()))
      throw new Error('Could not verify credits. Detection skipped.');
    if (!active()) return;
    if (
      balance.hoursRemaining.value !== 'unlimited' &&
      (balance.hoursRemaining.value ?? 0) < scan.credits
    )
      throw new Error('Insufficient personal credits. VOD saved without detection.');
    activity[id] = 'Detecting clips';
    const tracker = useClipDetectionTracking();
    if (tracker.isDetectionActive(pending.project)) return;
    const detector = useChunkedClipDetection();
    tracker.startDetection(pending.project);
    const unwatch = watch(detector.progress, (p) =>
      tracker.updateProgress(pending.project, p.progress, p.stage, p.message)
    );
    let failure = 'Automatic clip detection stopped.';
    try {
      const result = await detector.detectClipsWithChunking(pending.project, prompt.content, {
        startTime: scan.startTime,
        endTime: scan.endTime,
        overlapSeconds: 0,
        automation: { videoId: video.id, active },
        streamerMetadata: {
          display_name: profile.name,
          platform: rule.platform,
          creator_profile_id: id,
        },
      });
      failure = result.success ? '' : result.error || failure;
      if (failure) throw new Error(failure);
    } finally {
      unwatch();
      tracker.completeDetection(pending.project, failure);
    }
    if (active()) useToast().success('VOD clips ready', profile.name);
    return;
  }
  activity[id] = 'Checking';
  if (rule.platform === 'twitch' && (await checkTwitchLivestream(rule.channel)).isLive) return;
  if (rule.platform === 'kick' && (await checkKickLivestream(rule.channel)).isLive) return;
  if (rule.platform === 'YouTube' && (await checkYouTubeLivestream(rule.channel)).isLive) return;
  const clips = await catalog(rule);
  const vod = newestVod(clips);
  if (!vod || !active()) return;
  const key = vodKey(rule, vod.clipId);
  if (entry.seen.includes(key)) return;
  const download = await downloads.startDownload(
    vod.title,
    (vod.mp4Url || vod.playlistUrl)!,
    rule.channel,
    undefined,
    vod.clipId,
    vod.duration,
    {
      provider: rule.platform,
      pageUrl: vod.pageUrl,
      creatorProfileId: id,
      creatorWatermarkSettings:
        profile.watermark_id && profile.watermark_settings
          ? {
              watermarkId: id.startsWith('org-')
                ? 'org-asset-' + profile.watermark_id
                : String(profile.watermark_id),
              watermarkSettings:
                typeof profile.watermark_settings === 'string'
                  ? profile.watermark_settings
                  : JSON.stringify(profile.watermark_settings),
            }
          : undefined,
    }
  );
  if (!current() || automations.value[id] !== entry) return;
  entry.downloaded.push(key);
  entry.seen = [
    ...new Set([
      ...entry.seen,
      ...clips.filter((c) => !c.isLive).map((c) => vodKey(rule, c.clipId)),
    ]),
  ];
  const project = downloads.getDownload(download)?.projectId;
  if (active() && project) entry.pending = { download, project, clipId: vod.clipId };
  entry.error = undefined;
  persist();
  if (!project) throw new Error('Could not create a project for this VOD.');
}

async function tick() {
  if (busy || !current() || !navigator.onLine) return;
  busy = true;
  try {
    for (const [id, entry] of Object.entries(automations.value)) {
      if (
        !current() ||
        automations.value[id] !== entry ||
        entry.paused ||
        ((!entry.pending || entry.error) && Date.now() < (due.get(id) ?? 0))
      )
        continue;
      due.set(id, Date.now() + 15 * 60_000);
      try {
        await processEntry(id, entry);
      } catch (err) {
        if (!current() || automations.value[id] !== entry) continue;
        const message = err instanceof Error ? err.message : String(err);
        if (entry.error !== message) useToast().error('VOD automation', message);
        entry.error = message;
        persist();
      } finally {
        delete activity[id];
      }
    }
  } finally {
    busy = false;
  }
}

export function startVodAutomation(user: number) {
  account = user;
  due.clear();
  try {
    automations.value = JSON.parse(localStorage.getItem(storageKey()) || '{}');
  } catch {
    automations.value = {};
  }
  void tick();
  const timer = setInterval(tick, 5000);
  return () => {
    clearInterval(timer);
    account = null;
    automations.value = {};
  };
}
