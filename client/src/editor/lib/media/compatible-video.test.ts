import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaAsset } from '../../types/assets';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  readFile: vi.fn(),
  isTauri: vi.fn(),
  dispose: vi.fn(),
  track: { codec: 'hevc', displayWidth: 3840, displayHeight: 2160 },
}));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke, isTauri: mocks.isTauri }));
vi.mock('@tauri-apps/plugin-fs', () => ({ readFile: mocks.readFile }));
vi.mock('mediabunny', () => ({
  ALL_FORMATS: [],
  BlobSource: class {},
  Input: class {
    getPrimaryVideoTrack() {
      return Promise.resolve(mocks.track);
    }
    dispose() {
      mocks.dispose();
    }
  },
}));
import { prepareCompatibleVideo } from './compatible-video';

function asset(): MediaAsset {
  return {
    id: 'video',
    name: 'original.mp4',
    type: 'video',
    file: new File(['source'], 'original.mp4'),
    filePath: 'C:/original.mp4',
  };
}

describe('Windows HEVC compatibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('navigator', { userAgent: 'Windows' });
    mocks.isTauri.mockReturnValue(true);
    mocks.track.codec = 'hevc';
    mocks.invoke.mockResolvedValue({ proxy_path: 'C:/cached.mp4' });
    mocks.readFile.mockResolvedValue(new Uint8Array([1, 2, 3]));
  });
  afterEach(() => vi.unstubAllGlobals());
  it('preserves original video/audio/export source and full resolution', async () => {
    const original = asset();
    const result = await prepareCompatibleVideo(original);
    expect(result.file).toBe(original.file);
    expect(result.filePath).toBe(original.filePath);
    expect(result.videoDecodeFile?.size).toBe(3);
    expect(original.videoDecodeFile).toBeUndefined();
    expect(mocks.invoke).toHaveBeenCalledWith(
      'generate_proxy_file',
      expect.objectContaining({
        codec: 'h264_compat',
        width: 3840,
        height: 2160,
        trimStart: null,
        trimDuration: null,
      })
    );
    expect(mocks.dispose).toHaveBeenCalledOnce();
  });
  it('shares conversion when the same bytes are imported concurrently', async () => {
    mocks.invoke.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { proxy_path: 'C:/cached.mp4' };
    });
    const [first, second] = await Promise.all([
      prepareCompatibleVideo(asset()),
      prepareCompatibleVideo(asset()),
    ]);
    expect(first.videoDecodeFile).toBe(second.videoDecodeFile);
    expect(mocks.invoke).toHaveBeenCalledOnce();
  });
  it('leaves AVC and non-Windows playback alone', async () => {
    const original = asset();
    mocks.track.codec = 'avc';
    expect(await prepareCompatibleVideo(original)).toBe(original);
    vi.stubGlobal('navigator', { userAgent: 'Macintosh' });
    mocks.track.codec = 'hevc';
    expect(await prepareCompatibleVideo(original)).toBe(original);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('keeps the asset available if conversion fails', async () => {
    const original = asset();
    mocks.invoke.mockRejectedValueOnce(new Error('encoder unavailable'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await prepareCompatibleVideo(original)).toBe(original);
    expect(mocks.dispose).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
