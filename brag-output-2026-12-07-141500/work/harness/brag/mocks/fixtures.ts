// Documented demo fixture state for the brag film. Nothing here talks to a server.
// All accounts, org and profile names are fictional demo stand-ins.
import { reactive } from 'vue';

export const DEMO_ORG_ID = 42;
export const ORG = { id: DEMO_ORG_ID, name: 'Clippster Demo Org' };
export const CREATOR = { id: 7, name: 'Clippster Demo', profile_image_url: null, disabled: false, scope: 'org' };
export const EDITOR = { id: 3, email: 'editor@demo.invalid', name: 'Demo Editor' };

export const CAPTION = 'Octane takes the final ring with one gun. Full fight on stream.';

const acct = (id: number, platform: string) => ({
  id, organization_id: DEMO_ORG_ID, platform, username: 'clippster_demo', display_name: 'Clippster Demo',
  is_active: true, provider: 'post_for_me',
});
export const ORG_ACCOUNTS = [acct(101, 'instagram'), acct(102, 'x'), acct(103, 'tiktok'), acct(104, 'youtube')];

const H = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m, 0).toISOString();

const T = '/brag/';
export const CLIPS = [
  { id: 'clip-octane', name: 'Octane wins with one gun', file: 'octane_wins_with_one_gun_16-9_1', dur: 18.7, created: new Date(2026, 11, 7, 11, 40).getTime() },
  { id: 'clip-clutch', name: 'Insane clutch headshot, last shot', file: 'insane_clutch_headshot_last_shot_16-9_1', dur: 10.2, created: new Date(2026, 11, 6, 20, 10).getTime() },
  { id: 'clip-nade', name: 'Nade kill confirmation hype', file: 'nade_kill_confirmation_hype_16-9', dur: 19.3, created: new Date(2026, 11, 5, 21, 0).getTime() },
  { id: 'clip-kraber', name: 'Final 2v2 Kraber chaos', file: 'final_2v2_kraber_chaos_16-9_1', dur: 30.3, created: new Date(2026, 11, 4, 22, 30).getTime() },
  { id: 'clip-lifeline', name: 'Lifeline one tap headshot', file: 'lifeline_one_tap_headshot_16-9_1', dur: 33.6, created: new Date(2026, 11, 2, 19, 15).getTime() },
].map((c) => ({ ...c, thumb: `${T}th_${c.file}.jpg`, path: `C:/Clippster/builds/${c.file}.mp4` }));

function post(id: number, platform: any, status: any, at: string, caption: string, thumb: string, account: number) {
  return {
    id, platform, status, caption, media_url: 'r2://demo/' + id, thumbnail_url: thumb, media_type: 'video', owner_type: 'org',
    clip_id: null, scheduled_at: at, posted_at: status === 'published' ? at : null, post_id: null, post_url: null,
    error_message: null, attempts: 0, max_attempts: 3, can_edit: status !== 'published', can_cancel: status !== 'published',
    analytics: { view_count: 0, like_count: 0, comment_count: 0, save_count: 0, reach_count: 0, impressions_count: 0 },
    social_account: { id: account, platform, username: 'clippster_demo' },
    creator_profile: { id: CREATOR.id, name: CREATOR.name }, organization: ORG, submitted_by: EDITOR, campaign: null,
    inserted_at: H(7, 14, 6), updated_at: H(7, 14, 6),
  };
}

// State A (before): one earlier post already published.
export const PUBLISHED = post(480, 'youtube', 'published', H(3, 15, 0), 'Lifeline one tap headshot from Wednesday night', `${T}th_lifeline_one_tap_headshot_16-9_1.jpg`, 104);
// State B (after Schedule + background upload): three posts with status "scheduled".
export const SCHEDULED_TIMES: Record<string, [number, number]> = { instagram: [12, 0], tiktok: [17, 30], youtube: [19, 0] };
export const scheduledFor = (status: string) => [
  post(501, 'instagram', status, H(10, 12, 0), CAPTION, `${T}th_octane_wins_with_one_gun_16-9_1.jpg`, 101),
  post(502, 'tiktok', status, H(10, 17, 30), CAPTION, `${T}th_octane_wins_with_one_gun_16-9_1.jpg`, 103),
  post(503, 'youtube', status, H(10, 19, 0), CAPTION, `${T}th_octane_wins_with_one_gun_16-9_1.jpg`, 104),
];

// Film state, written by the timeline each frame and read by the patched components.
export const film: any = reactive({
  frame: 0,
  posts: [PUBLISHED],
  viewMode: 'month',
  showSidebar: true,
  selectedDay: null as string | null,
  dragOverDay: null as string | null,
  dialogOpen: false,
  dialogData: null as any,
  d: { platforms: [] as string[], same: true, globalTime: '15:15', times: {} as Record<string, string>, accounts: {} as Record<string, string>, caption: '', scheduling: false, success: 0 },
  drag: null as null | { x: number; y: number },
});
(window as any).__film = film;
(window as any).__fx = { allScheduled: (st: string) => [PUBLISHED, ...scheduledFor(st)], PUBLISHED, scheduledFor };
