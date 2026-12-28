import { describe, expect, it, vi } from 'vitest';
import { drawVideoContain, drawVideoCover } from './drawVideo';

describe('Studio media openings', () => {
  const camera = { videoWidth: 640, videoHeight: 360 } as HTMLVideoElement;

  it('crops a wide camera to the opening without drawing into the adjacent screen', () => {
    const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    drawVideoCover(ctx, camera, 1340, 372, 420, 360);
    expect(ctx.drawImage).toHaveBeenCalledWith(camera, 110, 0, 420, 360, 1340, 372, 420, 360);
  });

  it('centers the crop for a tall camera in a wide transformed opening', () => {
    const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const portrait = { videoWidth: 360, videoHeight: 640 } as HTMLVideoElement;
    drawVideoCover(ctx, portrait, -180, -120, 360, 240);
    expect(ctx.drawImage).toHaveBeenCalledWith(portrait, 0, 200, 360, 240, -180, -120, 360, 240);
  });

  it('keeps the entire screen visible for contain', () => {
    const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    drawVideoContain(ctx, camera, 10, 20, 320, 240);
    expect(ctx.drawImage).toHaveBeenCalledWith(camera, 10, 50, 320, 180);
  });
});
