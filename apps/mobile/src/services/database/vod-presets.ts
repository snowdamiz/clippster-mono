import type { ActiveVodPresetConfig } from '@clippster/shared-types';
import { createDefaultActiveVodPresetConfig, parseActiveVodPresetConfig } from '@clippster/shared-types';
import { getDatabase, timestamp } from './index';

export async function getProjectVodPresetConfig(
  projectId: string,
  clipId?: string | null,
): Promise<ActiveVodPresetConfig | null> {
  const db = getDatabase();
  const row = await db.getFirstAsync<{ active_vod_preset_config: string | null }>(
    'SELECT active_vod_preset_config FROM projects WHERE id = ?',
    [projectId],
  );
  const config = parseActiveVodPresetConfig(row?.active_vod_preset_config);
  if (!config || !clipId || !row?.active_vod_preset_config) return config;
  const overrides = JSON.parse(row.active_vod_preset_config).clipFraming;
  return overrides && Object.hasOwn(overrides, clipId)
    ? { ...config, ...overrides[clipId] } : config;
}

export async function setProjectVodPresetConfig(
  projectId: string,
  config: ActiveVodPresetConfig,
  presetId: string | null = null,
): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    `UPDATE projects SET active_vod_preset_id = ?, active_vod_preset_config = json_set(?, '$.clipFraming',
       json(COALESCE(json_extract(CASE WHEN json_valid(active_vod_preset_config) THEN active_vod_preset_config END, '$.clipFraming'), '{}'))),
       updated_at = ? WHERE id = ?`,
    [presetId, JSON.stringify(config), timestamp(), projectId],
  );
}

export async function getOrCreateProjectVodPresetConfig(
  projectId: string,
  defaultRatio: '9:16' | '16:9' = '9:16',
  clipId?: string,
): Promise<ActiveVodPresetConfig> {
  const existing = await getProjectVodPresetConfig(projectId, clipId);
  if (existing) return existing;
  const config = createDefaultActiveVodPresetConfig(defaultRatio);
  await setProjectVodPresetConfig(projectId, config);
  return config;
}

export async function clearProjectVodPresetConfig(projectId: string): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    'UPDATE projects SET active_vod_preset_id = NULL, active_vod_preset_config = NULL, updated_at = ? WHERE id = ?',
    [timestamp(), projectId],
  );
}

export async function setClipFraming(projectId: string, clipId: string, config: ActiveVodPresetConfig) {
  const result = await getDatabase().runAsync(
    `UPDATE projects SET active_vod_preset_config = json_set(COALESCE(active_vod_preset_config, ?), ?, json(?)), updated_at = ?
     WHERE id = ? AND EXISTS (SELECT 1 FROM clips WHERE id = ? AND project_id = projects.id)`,
    [JSON.stringify(createDefaultActiveVodPresetConfig('9:16')), '$.clipFraming.' + JSON.stringify(clipId),
      JSON.stringify({ framingConfig: config.framingConfig ?? null, targetAspectRatio: config.targetAspectRatio }),
      timestamp(), projectId, clipId],
  );
  if (!result.changes) throw new Error('Clip no longer belongs to this project');
}
