import { expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { prepareYouTubeVideoAttach } from './thumbnailVideoPrepare';

vi.mock('@/services/api', () => ({ default: {} }));
vi.mock('@/services/database/transcripts', () => ({}));
vi.mock('@/services/youtube', () => ({ extractYouTubeVideoId: () => 'abcdefghijk' }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), Channel: class {} }));

it('attaches reference frames from the desktop command with a progress channel', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce(JSON.stringify({ transcript: 'caption '.repeat(10) }))
    .mockResolvedValueOnce({
      metadata: { displayName: 'Movie', duration: 14 },
      frames: [{ timestamp: 3, base64Data: 'YWJj', mimeType: 'image/png' }],
    });
  const result = await prepareYouTubeVideoAttach('https://youtu.be/abcdefghijk');
  expect(invoke).toHaveBeenCalledWith('prepare_reference_video', {
    input: { jobId: expect.any(String), kind: 'url', value: 'https://www.youtube.com/watch?v=abcdefghijk' },
    onEvent: expect.objectContaining({ onmessage: expect.any(Function) }),
  });
  expect(result.keyFrames[0]).toMatchObject({ timestamp: 3, url: 'data:image/png;base64,YWJj' });
  expect(result.video_title).toBe('Movie');
});
