import { SYSTEM_DETECTION_PROMPTS } from '@clippster/shared-types';
const T = 1798300000;
export const PROMPTS = SYSTEM_DETECTION_PROMPTS.map((p: any) => ({ id: p.id, name: p.name, content: p.content, user_id: null, created_at: T, updated_at: T }));
const link = (c: string, i: number, platform: string, id: string, name: string) => ({ id: `${c}-l${i}`, creator_profile_id: c, platform, platform_id: id, display_name: name, profile_image_url: null, monitored_streamer_id: null, is_primary: i === 0, created_at: T });
const mk = (id: string, name: string, description: string, img: string, links: [string, string, string][], b: number[]) => ({
  id, name, description, profile_image_path: '/media/' + img, intro_id: b[0] ? 'x' : null, outro_id: b[1] ? 'x' : null, watermark_id: b[2] ? 'x' : null,
  scope: 'streamer', disabled: 0, user_id: '1', created_at: T, updated_at: T, platform_links: links.map((l, i) => link(id, i, l[0], l[1], l[2])),
});
export const CREATORS = [
  mk('c1', 'Ember Lanes', 'Sim racing and late-night IRL', 'av_ember.jpg', [['twitch', 'emberlanes_demo', 'emberlanes'], ['kick', 'emberlanes_demo', 'emberlanes']], [1, 1, 1]),
  mk('c2', 'Kit Marlowe', 'Variety, horror, chaos', 'av_kit.jpg', [['kick', 'kitmarlowe_demo', 'kitmarlowe']], [1, 0, 1]),
  mk('c3', 'After Hours', 'Weekly gaming talk show', 'av_after.jpg', [['YouTube', 'afterhours_demo', 'After Hours'], ['twitch', 'afterhours_demo', 'afterhours']], [1, 1, 1]),
  mk('c4', 'Dax Oduya', 'Just chatting, big guests', 'av_dax.jpg', [['kick', 'daxoduya_demo', 'daxoduya'], ['rumble', 'daxoduya_demo', 'daxoduya']], [0, 0, 1]),
  mk('c5', 'Rowan Hale', 'Speedruns and challenge runs', 'av_rowan.jpg', [['twitch', 'rowanhale_demo', 'rowanhale']], [1, 1, 0]),
  mk('c6', 'Desk 02', 'Co-op nights', 'av_desk.jpg', [['twitch', 'desk02_demo', 'desk02'], ['YouTube', 'desk02_demo', 'Desk 02']], [0, 1, 1]),
  mk('c7', 'Tabletop Live', 'Long-form tabletop sessions', 'av_table.jpg', [['YouTube', 'tabletop_demo', 'Tabletop Live']], [1, 0, 0]),
  mk('c8', 'Pit Crew', 'Racing league watch-alongs', 'av_pit.jpg', [['kick', 'pitcrew_demo', 'pitcrew']], [1, 1, 1]),
] as any[];
export const VOD = '8 hours to the Canyon Cup final';
const hms = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;
const C: [string, number, number, number, number, string, string][] = [
  ['Last-corner overtake for the win', hms(3, 31, 8), 38, 96, .97, 'Peak reaction as the final overtake lands', 'gameplay_26.jpg'],
  ['Total disbelief, caught on camera', hms(1, 12, 40), 29, 92, .95, 'Big emotional reaction with clear context', 'facecam_29.jpg'],
  ['Threads the arch at full speed', hms(2, 8, 15), 34, 88, .93, 'High-risk move, instant payoff', 'gameplay_16.jpg'],
  ['Photo finish by a hundredth', hms(0, 24, 30), 41, 83, .91, 'Tight finish that builds to the line', 'gameplay_21.jpg'],
  ['Final sector comeback', hms(2, 54, 2), 46, 79, .9, 'Comeback with a clear start and finish', 'gameplay_19.jpg'],
];
export const CLIPS = C.map(([name, st, d, v, c, why, img], i) => ({
  id: 'k' + i, project_id: 'p1', name, file_path: null, thumbnail_path: '/media/' + img, built_thumbnail_path: null, builtin_thumbnail_path: null, duration: d, start_time: st, end_time: st + d, status: 'detected', build_status: null, created_at: T + i, updated_at: T + i,
  current_version_id: 'v' + i, current_version_name: name, current_version_description: why, current_version_start_time: st, current_version_end_time: st + d, current_version_confidence_score: c, current_version_virality_score: v,
  current_version_relevance_score: .9, current_version_detection_reason: why, current_version_tags: null, current_version_change_type: 'detected', current_version_created_at: T,
  detection_session_id: 's1', session_created_at: T, session_run_color: '#38bdf8', session_prompt: (PROMPTS as any).find((p: any) => p.name.startsWith('Gaming')).content, run_number: 1, rn: 1,
}));
export const RAW = { id: 'r1', project_id: 'p1', file_path: 'C:\\Users\\demo\\Videos\\Clippster\\canyon-cup-final.mp4', original_filename: 'canyon-cup-final.mp4', duration: 28800, thumbnail_path: null, width: 1920, height: 1080, created_at: T, updated_at: T, source_clip_id: 'demo' };
export const PROJECT = { id: 'p1', name: VOD, description: null, parent_id: null, thumbnail_path: null, created_at: T, updated_at: T, user_id: '1' };
