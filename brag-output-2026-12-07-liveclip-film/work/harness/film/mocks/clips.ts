export * from '@/services/database/clips?real';
import { film, MOMENT, MEDIA } from './services';
export async function getAllClips() {
  if (!film.clipBuilt) return [];
  return [{
    id: MOMENT.clipId, project_id: MOMENT.projectId, project_name: MOMENT.projectName, name: MOMENT.title,
    file_path: 'C:\\Users\\demo\\AppData\\Roaming\\clippster\\clips\\1v3_Clutch_on_2_HP.mp4',
    duration: MOMENT.duration, start_time: MOMENT.startTime, end_time: MOMENT.endTime,
    build_status: 'completed', built_file_path: MOMENT.buildFile, built_thumbnail_path: MEDIA.buildThumb,
    built_duration: MOMENT.duration, built_at: Date.now() - 60_000, created_at: Date.now() - 3_600_000,
    updated_at: Date.now() - 60_000, cover_image_id: null, cover_image_path: null,
  } as any];
}
