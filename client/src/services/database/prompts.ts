import { SYSTEM_DETECTION_PROMPTS } from '@clippster/shared-types';
import { getDatabase, timestamp, generateId, getCurrentUserId } from './core';
import type { Prompt } from './types';

// Prompt queries
export async function createPrompt(name: string, content: string): Promise<string> {
  const db = await getDatabase();
  const id = generateId();
  const now = timestamp();
  const userId = getCurrentUserId();

  await db.execute(
    'INSERT INTO prompts (id, name, content, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, name, content, userId, now, now]
  );

  return id;
}

export async function getPrompt(id: string): Promise<Prompt | null> {
  const db = await getDatabase();
  const result = await db.select<Prompt[]>('SELECT * FROM prompts WHERE id = ?', [id]);
  return result[0] || null;
}

export async function getAllPrompts(): Promise<Prompt[]> {
  const db = await getDatabase();
  const userId = getCurrentUserId();

  // Custom ordering: Default Clip Detector first, then other system prompts alphabetically, then user prompts
  const orderClause = `ORDER BY 
    CASE 
      WHEN name = 'Default Clip Detector' THEN 1
      WHEN user_id IS NULL THEN 2
      ELSE 3
    END,
    name`;

  if (userId === null) {
    return await db.select<Prompt[]>(`SELECT * FROM prompts WHERE user_id IS NULL ${orderClause}`);
  }

  return await db.select<Prompt[]>(
    `SELECT * FROM prompts WHERE user_id = ? OR user_id IS NULL ${orderClause}`,
    [userId]
  );
}

export async function updatePrompt(id: string, name?: string, content?: string): Promise<void> {
  const db = await getDatabase();
  const now = timestamp();

  const updates: string[] = [];
  const values: any[] = [];

  if (name !== undefined) {
    updates.push('name = ?');
    values.push(name);
  }
  if (content !== undefined) {
    updates.push('content = ?');
    values.push(content);
  }

  updates.push('updated_at = ?');
  values.push(now);
  values.push(id);

  await db.execute(`UPDATE prompts SET ${updates.join(', ')} WHERE id = ?`, values);
}

export async function deletePrompt(id: string): Promise<void> {
  const db = await getDatabase();
  await db.execute('DELETE FROM prompts WHERE id = ?', [id]);
}

// Refresh built-ins in place so saved preset references and user prompts survive updates.
export async function seedDetectionPrompts(): Promise<void> {
  const db = await getDatabase();
  const now = timestamp();

  for (const { name, content } of SYSTEM_DETECTION_PROMPTS) {
    await db.execute(
      'UPDATE prompts SET content = ?, updated_at = ? WHERE name = ? AND user_id IS NULL AND content IS NOT ?',
      [content, now, name, content]
    );
    await db.execute(
      `INSERT INTO prompts (id, name, content, user_id, created_at, updated_at)
       SELECT ?, ?, ?, NULL, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE name = ? AND user_id IS NULL)`,
      [generateId(), name, content, now, now, name]
    );
  }
}
