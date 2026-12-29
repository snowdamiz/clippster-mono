import { getDatabase, timestamp, generateId } from './core';
import type { ClipVersion } from './types';

export async function createClipVersion(
  clipId: string,
  sessionId: string,
  versionNumber: number,
  clipData: {
    name: string;
    description?: string;
    startTime: number;
    endTime: number;
    confidenceScore?: number;
    viralityScore?: number;
    relevanceScore?: number;
    detectionReason?: string;
    tags?: string[];
  },
  changeType: 'detected' | 'modified' | 'deleted',
  changeDescription?: string,
  parentVersionId?: string
): Promise<string> {
  const db = await getDatabase();
  const id = generateId();
  const now = timestamp();

  await db.execute(
    `INSERT INTO clip_versions (
      id, clip_id, session_id, version_number, parent_version_id,
      name, description, start_time, end_time,
      confidence_score, virality_score, relevance_score, detection_reason, tags,
      change_type, change_description, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      clipId,
      sessionId,
      versionNumber,
      parentVersionId || null,
      clipData.name,
      clipData.description || null,
      clipData.startTime,
      clipData.endTime,
      clipData.confidenceScore || null,
      clipData.viralityScore || null,
      clipData.relevanceScore || null,
      clipData.detectionReason || null,
      clipData.tags ? JSON.stringify(clipData.tags) : null,
      changeType,
      changeDescription || null,
      now,
    ]
  );

  return id;
}

export async function getClipVersion(id: string): Promise<ClipVersion | null> {
  const db = await getDatabase();
  const result = await db.select<ClipVersion[]>('SELECT * FROM clip_versions WHERE id = ?', [id]);
  return result[0] || null;
}

export async function getClipVersionsByClipId(clipId: string): Promise<ClipVersion[]> {
  const db = await getDatabase();
  return await db.select<ClipVersion[]>(
    'SELECT * FROM clip_versions WHERE clip_id = ? ORDER BY version_number DESC',
    [clipId]
  );
}

export async function getClipVersionsBySessionId(sessionId: string): Promise<ClipVersion[]> {
  const db = await getDatabase();
  return await db.select<ClipVersion[]>(
    'SELECT * FROM clip_versions WHERE session_id = ? ORDER BY version_number',
    [sessionId]
  );
}

export async function getCurrentClipVersion(clipId: string): Promise<ClipVersion | null> {
  const db = await getDatabase();
  const result = await db.select<ClipVersion[]>(
    `SELECT cv.* FROM clip_versions cv
     JOIN clips c ON c.current_version_id = cv.id
     WHERE c.id = ?`,
    [clipId]
  );
  return result[0] || null;
}

export function excludeRange(segments: { start_time: number; end_time: number }[], start: number, end: number) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error('Invalid selection');
  return segments.flatMap(segment => [
    { start_time: segment.start_time, end_time: Math.min(segment.end_time, start) },
    { start_time: Math.max(segment.start_time, end), end_time: segment.end_time },
  ].filter(part => part.end_time > part.start_time));
}

export async function removeClipRange(clipId: string, start: number, end: number) {
  const version = await getCurrentClipVersion(clipId);
  if (!version) throw new Error('Select a versioned clip first.');
  const { getClipSegmentsByVersionId } = await import('./clip-segments');
  const segments = await getClipSegmentsByVersionId(version.id);
  const original = segments.length ? segments : [version];
  if (!original.some(part => part.start_time < end && part.end_time > start))
    throw new Error('Selection is outside this clip.');
  const remaining = excludeRange(original, start, end);
  if (!remaining.length) throw new Error('The selection would remove the entire clip.');
  await saveRevision(version, remaining, 'Removed transcript selection');
}

export async function restoreClipVersion(clipId: string, versionId: string): Promise<void> {
  // Get the version to restore
  const version = await getClipVersion(versionId);
  if (!version) {
    throw new Error(`Version ${versionId} not found`);
  }

  if (version.clip_id !== clipId) throw new Error("Version belongs to another clip");
  const { getClipSegmentsByVersionId } = await import("./clip-segments");
  await saveRevision(version, await getClipSegmentsByVersionId(version.id), "Restored version " + version.version_number);
}

async function saveRevision(version: ClipVersion, segments: { start_time: number; end_time: number }[], description: string) {
  const db = await getDatabase();
  const clipId = version.clip_id;
  const start = segments[0]?.start_time ?? version.start_time;
  const end = segments[segments.length - 1]?.end_time ?? version.end_time;
  const newVersionId = await createClipVersion(
    clipId,
    version.session_id,
    await getNextVersionNumber(clipId),
    {
      name: version.name,
      description: version.description || undefined,
      startTime: start,
      endTime: end,
      confidenceScore: version.confidence_score || undefined,
      viralityScore: version.virality_score || undefined,
      relevanceScore: version.relevance_score || undefined,
      detectionReason: version.detection_reason || undefined,
      tags: version.tags ? JSON.parse(version.tags) : undefined,
    },
    'modified',
    description,
    version.id
  );

  let duration = 0;
  for (const [index, part] of segments.entries()) {
    const seconds = part.end_time - part.start_time;
    duration += seconds;
    await db.execute('INSERT INTO clip_segments (id, clip_version_id, segment_index, start_time, end_time, duration, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [generateId(), newVersionId, index, part.start_time, part.end_time, seconds, timestamp()]);
  }
  await db.execute('UPDATE clips SET current_version_id = ?, name = ?, start_time = ?, end_time = ?, duration = ?, updated_at = ? WHERE id = ?',
    [newVersionId, version.name, start, end, duration || end - start, timestamp(), clipId]);
}

async function getNextVersionNumber(clipId: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.select<{ max_version: number }[]>(
    'SELECT COALESCE(MAX(version_number), 0) as max_version FROM clip_versions WHERE clip_id = ?',
    [clipId]
  );
  return (result[0]?.max_version || 0) + 1;
}
