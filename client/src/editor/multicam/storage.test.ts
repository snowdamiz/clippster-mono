import { expect, it, vi } from 'vitest';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDefaultScene } from '../lib/scenes';
import { buildSequence, switchAngle, type Sequence } from './sequence';
import type { VideoTrack } from '../types/timeline';
import { storageService } from '../storage/tauri-storage-adapter';

let db: DatabaseSync;
vi.mock('@/services/database/core', () => ({
  getCurrentUserId: () => 1,
  getDatabase: () => ({
    execute: (sql: string, args: SQLInputValue[]) => db.prepare(sql).run(...args),
    select: (sql: string, args: SQLInputValue[]) => db.prepare(sql).all(...args),
  }),
}));

it('saves, reopens and switches a 16-camera sequence in the SQLite project table', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'multicam-'));
  const path = join(dir, 'project.sqlite');
  db = new DatabaseSync(path);
  try {
    db.exec(readFileSync('src-tauri/migrations/082_add_opencut_editor_projects.sql', 'utf8'));
    const scene = buildDefaultScene({ name: 'Multicam', isMain: true });
    const s: Sequence = {
      audioId: 'mix',
      fps: 30,
      angles: Array.from({ length: 16 }, (_, i) => ({
        id: String(i),
        name: 'Camera ' + i,
        duration: 25,
        offset: i / 30,
        role: 'Speaker',
        priority: 1,
      })),
      master: { id: 'audio', name: 'Mic', duration: 20, offset: 0 },
    };
    scene.tracks = buildSequence(scene.tracks, s, [
      { time: 0, id: '0' },
      { time: 3, id: '15' },
    ]);
    const project = {
      scenes: [scene],
      currentSceneId: scene.id,
      metadata: {
        name: 'test',
        id: 'test',
        duration: 20,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      settings: {
        fps: 30,
        canvasSize: { width: 640, height: 360 },
        background: { type: 'color' as const, color: '#000000' },
      },
      version: 1,
    };
    await storageService.saveProject({ project });
    db.close();
    db = new DatabaseSync(path);
    const saved = await storageService.loadProject({ id: 'test' });
    const tracks = saved!.project.scenes[0].tracks;
    expect(tracks).toEqual(scene.tracks);
    tracks[0] = switchAngle(tracks[0] as VideoTrack, 7, '9');
    await storageService.saveProject(saved!);
    const updated = await storageService.loadProject({ id: 'test' });
    expect(updated!.project.scenes[0].tracks[0].elements[2]).toMatchObject({
      mediaId: '9',
      trimStart: 7.3,
    });
  } finally {
    db.close();
    unlinkSync(path);
    rmdirSync(dir);
  }
});
