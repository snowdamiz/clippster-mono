/**
 * FIXTURE STATE for the Clippster product film.
 *
 * Every value here is invented demo data. Nothing was produced by a real
 * detection run, real build, real account or real scheduled post.
 * The shapes follow the repo's own types (services/database/types.ts,
 * services/schedulingApi.ts, services/clipperProfileApi.ts).
 */
import { reactive } from 'vue';

export const MEDIA = {
  avatar: '/media/avatar.png',
  sourceVideo: '/media/source_16x9.webm',
  sourceThumb: '/media/source_thumb.jpg',
  buildVideo: '/media/build_9x16.webm',
  buildThumb: '/media/build_thumb.jpg',
};

/** One identity carried through every scene. */
export const MOMENT = {
  streamer: 'nova_plays',
  platform: 'Kick',
  viewerCount: 1284,
  projectId: 'proj_auto_nova_1207',
  projectName: 'Auto Clip - nova_plays Live 12/7/2026, 5:08:14 PM',
  clipId: 'clip_1v3_clutch',
  versionId: 'ver_1v3_clutch_1',
  title: '1v3 Clutch on 2 HP',
  /** Session-relative seconds, as written by savePendingClip(). 38:12 → 38:36 */
  startTime: 2292,
  endTime: 2316,
  duration: 24,
  viralityScore: 91,
  detectionReason: 'Streamer wins a 1v3 at 2 HP seconds after chat calls the round lost',
  promptLabel: 'Default (Viral Moments)',
  buildId: 'build_1v3_clutch_9x16',
  buildFile: 'C:\\Users\\demo\\AppData\\Roaming\\clippster\\builds\\1v3_Clutch_on_2_HP_9-16_1.mp4',
  account: { id: 7, platform: 'tiktok', username: 'clippster.demo', display_name: 'Clippster Demo' },
  caption: 'Chat called the round lost. 1v3 on 2 HP. #clutch #gaming',
  scheduleTime: '18:30',
};

/** Normalized regions shown in the Manual framing editor (match gen_media.py). */
export const FRAMING_9x16 = {
  mode: 'manual' as const,
  targetAspectRatio: '9:16',
  sourceAspectRatio: '16:9',
  sourceFrameMode: 'none' as const,
  regions: [
    {
      id: 'r_face',
      color: '#4F9DFF',
      label: 'Facecam',
      displayNumber: 1,
      source: { x: 0.025, y: 0.04, width: 0.27, height: 0.27 },
      output: { x: 0, y: 0, width: 1, height: 608 / 1920 },
      aspectRatioLocked: false,
    },
    {
      id: 'r_game',
      color: '#FF6B6B',
      label: 'Gameplay',
      displayNumber: 2,
      source: { x: 470 / 1280, y: 0, width: 593 / 1280, height: 1 },
      output: { x: 0, y: 612 / 1920, width: 1, height: 1308 / 1920 },
      aspectRatioLocked: false,
    },
  ],
};

/** Transcript words persisted for the clip (fixture; 0-based clip time). */
export const TRANSCRIPT_WORDS = [
  ['okay', 0.3, 0.6], ['two', 0.7, 0.95], ['HP,', 0.95, 1.4], ['three', 1.6, 1.9], ['of', 1.9, 2.05], ['them', 2.05, 2.5],
  ['chat', 3.0, 3.3], ['says', 3.3, 3.6], ["I'm", 3.6, 3.8], ['done', 3.8, 4.4], ['watch', 5.0, 5.4], ['this', 5.4, 6.0],
  ['ONE', 7.0, 7.7], ['okay', 8.3, 8.6], ['okay', 8.6, 9.0], ['okay', 9.0, 9.4], ['TWO', 10.6, 11.4], ["he's", 12.2, 12.4],
  ['behind', 12.4, 12.8], ['the', 12.8, 12.9], ['wall', 12.9, 13.4], ['THREE', 14.3, 15.0], ['NO', 15.4, 15.8], ['WAY', 15.8, 16.5],
  ['TWO', 17.4, 17.8], ['HP', 17.8, 18.3], ['ONE', 18.6, 18.9], ['V', 18.9, 19.1], ['THREE', 19.1, 19.7], ['chat', 20.5, 20.8],
  ['clip', 20.8, 21.1], ['that', 21.1, 21.6], ["LET'S", 22.2, 22.6], ['GOOO', 22.6, 23.6],
].map(([word, start, end]) => ({ word: word as string, start: start as number, end: end as number }));

/** Global, film-controlled state. Playwright drives it via window.film. */
export const film = reactive({
  screen: 'live' as 'live' | 'projects' | 'calendar',
  activeNav: '/live-clip',
  // live
  detecting: false,
  showRealtimeDialog: false,
  logs: [] as Array<{ id: string; timestamp: string; message: string; status: 'loading' | 'success' | 'info' }>,
  // projects
  showFolder: false,
  folderTab: 'segments' as 'segments' | 'clips',
  clipBuilt: false,
  clipBuilding: false,
  showBuildDialog: false,
  buildStep: 'platforms' as 'platforms' | 'framing' | 'export' | 'addons',
  selectedRatios: ['16:9'] as string[],
  framingConfigured: false,
  showPOI: false,
  previewPlaying: false,
  // calendar
  scheduledPosts: [] as any[],
  calendarMounted: false,
});

export function buildScheduledPost(scheduledAtIso: string) {
  return {
    id: 4101,
    platform: 'tiktok',
    status: 'scheduled',
    caption: MOMENT.caption,
    media_url: MOMENT.buildFile,
    thumbnail_url: MEDIA.buildThumb,
    media_type: 'video',
    owner_type: 'user',
    clip_id: MOMENT.clipId,
    scheduled_at: scheduledAtIso,
    posted_at: null,
    post_id: null,
    post_url: null,
    error_message: null,
    attempts: 0,
    max_attempts: 3,
    can_edit: true,
    can_cancel: true,
    analytics: { view_count: 0, like_count: 0, comment_count: 0, save_count: 0, reach_count: 0, impressions_count: 0 },
    social_account: { id: MOMENT.account.id, platform: 'tiktok', username: MOMENT.account.username },
  };
}

(window as any).film = film;
