import { invoke } from '@tauri-apps/api/core';
import { getStoragePaths } from '@/services/storage';
import { useInEditorClips } from '@/stores/useInEditorClips';
import { deleteProjectWithRetention, deleteRawVideo, getDatabase, getRawVideosByProjectId } from '@/services/database';

export async function deleteProjectWithFiles(projectId: string): Promise<void> {
  const inEditorStore = useInEditorClips();
  inEditorStore.hydrate();
  // Get in-editor clip IDs to preserve them during deletion
  const inEditorClipIds = new Set(inEditorStore.entries.map((e) => e.clipId));

  // Deletion detaches raw_videos, so capture their paths before the database change.
  const videos = await getRawVideosByProjectId(projectId);
  const { retainedClipIds } = await deleteProjectWithRetention(projectId, inEditorClipIds);
  if (!videos.length) return;

  const paths = await getStoragePaths();
  const db = await getDatabase();
  const normalize = (path: string) => path.split('\\').join('/');
  const recordings = normalize(paths.base) + '/livestream_recordings/';
  const sessions = new Set<string>();
  // An editor entry can point directly at the managed source without a separate copy.
  const editorSources = new Set(
    inEditorStore.entries.map(({ assetPath }) => normalize(assetPath || '').toLowerCase())
  );
  const command = retainedClipIds.length ? 'delete_video_file' : 'delete_raw_video_files';

  for (const video of videos) {
    const path = normalize(video.file_path);
    if (editorSources.has(path.toLowerCase())) continue;

    try {
      await invoke('delete_proxy_files', { sourceId: video.id });
    } catch (err) {
      console.warn('[Projects] Could not delete proxy', video.id, err);
    }

    const managed = path.startsWith(normalize(paths.videos) + '/') || path.startsWith(recordings);
    if (managed && !path.split('/').includes('..')) {
      const shared = await db.select<{ id: string }[]>(
        "SELECT id FROM raw_videos WHERE id != ? AND replace(file_path, char(92), '/') = ? COLLATE NOCASE LIMIT 1",
        [video.id, path]
      );
      if (!shared.length) {
        const thumb = normalize(video.thumbnail_path || '');
        await invoke(command, {
          filePath: video.file_path,
          thumbnailPath: thumb.startsWith(normalize(paths.thumbnails) + '/') && !thumb.split('/').includes('..')
            ? video.thumbnail_path : null,
        });
        if (path.startsWith(recordings)) {
          const [session, file] = path.slice(recordings.length).split('/');
          if (session && session !== '.' && file) sessions.add(session);
        }
      }
    }
    // Removing the row cascades into transcript and waveform caches.
    if (!retainedClipIds.length) await deleteRawVideo(video.id);
  }

  // Other segment projects can still use this recording directory.
  for (const sessionId of sessions) {
    const remaining = await db.select<{ id: string }[]>(
      "SELECT id FROM raw_videos WHERE instr(lower(replace(file_path, char(92), '/')), lower(?)) = 1 LIMIT 1",
      [recordings + sessionId + '/']
    );
    if (!remaining.length) await invoke('delete_livestream_recording', { sessionId });
  }
}
