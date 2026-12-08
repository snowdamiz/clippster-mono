export * from '@/services/database/clip-build?real';
import { MOMENT } from './services';
export async function getClipBuilds(clipId: string) {
  if (clipId !== MOMENT.clipId) return [];
  return [{
    id: MOMENT.buildId, clip_id: MOMENT.clipId, aspect_ratios: '["9:16"]', quality: 'high', frame_rate: 30,
    output_format: 'mp4', include_subtitles: 1, file_path: MOMENT.buildFile, output_paths: JSON.stringify([MOMENT.buildFile]),
    thumbnail_path: null, file_size: 9_800_000, duration: MOMENT.duration, build_number: 1, status: 'completed',
    error_message: null, progress: 100, organization_id: null, organization_name: null, campaign_id: null,
    campaign_name: null, branding_profile_id: null, branding_type: 'personal', is_published: 0, published_at: null,
    started_at: Date.now() - 120_000, completed_at: Date.now() - 60_000, created_at: Date.now() - 60_000,
  } as any];
}
