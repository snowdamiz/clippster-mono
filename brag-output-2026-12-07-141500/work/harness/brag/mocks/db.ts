import { CLIPS, ORG } from './fixtures';
export const getAllClips = async () => CLIPS.map((c) => ({ id: c.id, name: c.name, project_name: 'Apex stream VODs', built_duration: c.dur, built_file_path: c.path, built_thumbnail_path: null }));
export const getClipBuilds = async (clipId: string) => {
  const c = CLIPS.find((x) => x.id === clipId)!;
  return [{ id: 'build-' + c.id, status: 'completed', file_path: c.path, output_paths: null, duration: c.dur, created_at: c.created, branding_type: 'org', organization_id: ORG.id, organization_name: ORG.name, thumbnail_path: c.thumb }];
};
export const getThumbnailByClipId = async () => null;
export const getStoragePath = async () => 'C:/Clippster/thumbnails';
