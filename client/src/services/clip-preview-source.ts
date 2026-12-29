import { resolveTranscriptWords } from '@/editor/bridge/clip-transcript';
import type { PreviewSource } from '@/editor/templates/record-preview';
import { recallRegions } from '@/editor/templates/region-memory';
import {
  loadRawVideosForClipProject,
  resolveClipTimeRangeForExtraction,
  resolveVodPathForClipExtraction,
} from './clip-vod-extract';
import { getClipSegmentsByClipId } from './database/clip-segments';
import { getClip } from './database/clips';
import { getCreatorSkillEdit } from './database/creator-skill-edits';
import { getProject } from './database/projects';
import { resolvePoiVideoSource } from './poiRuntime';

/** The original footage and words of a detected clip, to preview templates before it has a project. */
export async function resolveClipPreviewSource(
  clip: { id: string; title: string },
  signal: AbortSignal
): Promise<PreviewSource | null> {
  const row = await getClip(clip.id);
  if (!row?.project_id) return null;
  const [project, segments, skillEdit] = await Promise.all([
    getProject(row.project_id),
    getClipSegmentsByClipId(clip.id),
    getCreatorSkillEdit(clip.id),
  ]);
  const range = resolveClipTimeRangeForExtraction({ ...row, current_version_segments: segments });
  const start = segments[0]?.start_time ?? range.startTime;
  const path =
    skillEdit?.rawSource.path ||
    resolveVodPathForClipExtraction(row, await loadRawVideosForClipProject(row.project_id, project?.parent_id));
  signal.throwIfAborted();

  const [url, words, regions] = await Promise.all([
    resolvePoiVideoSource(path, true),
    resolveTranscriptWords(
      row.project_id,
      { sourceClipId: clip.id, sourceClipStartTime: range.startTime, sourceClipEndTime: range.endTime },
      signal
    ),
    recallRegions(row.project_id),
  ]);
  return {
    url,
    start,
    duration: segments[0] ? segments[0].end_time - segments[0].start_time : range.endTime - range.startTime,
    title: clip.title,
    words,
    regions,
  };
}
