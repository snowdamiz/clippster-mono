import { isTauri, invoke } from '@tauri-apps/api/core';
import { readFile } from '@tauri-apps/plugin-fs';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import type { MediaAsset } from '../../types/assets';

const pendingCopies = new Map<string, Promise<File>>();

function createCompatibleFile(
  sourceHash: string,
  sourcePath: string,
  width: number,
  height: number
): Promise<File> {
  const existing = pendingCopies.get(sourceHash);
  if (existing) return existing;
  const pending = (async () => {
    const { proxy_path } = await invoke<{ proxy_path: string }>('generate_proxy_file', {
      sourcePath,
      sourceId: `editor-avc-v2-${sourceHash}`,
      width: Math.ceil(width / 2) * 2,
      height: Math.ceil(height / 2) * 2,
      codec: 'h264_compat',
      quality: 'high',
      trimStart: null,
      trimDuration: null,
    });
    const bytes = await readFile(proxy_path);
    return new File([bytes], 'compatible.mp4', { type: 'video/mp4' });
  })().finally(() => pendingCopies.delete(sourceHash));
  pendingCopies.set(sourceHash, pending);
  return pending;
}

/** Keep native export/audio on the original; only browser video decode uses this copy. */
export async function prepareCompatibleVideo(asset: MediaAsset): Promise<MediaAsset> {
  if (
    asset.type !== 'video' ||
    !asset.filePath ||
    !asset.file.size ||
    asset.videoDecodeFile ||
    !isTauri() ||
    !navigator.userAgent.includes('Windows')
  )
    return asset;

  const input = new Input({ source: new BlobSource(asset.file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (track?.codec !== 'hevc') return asset;
    const digest = await crypto.subtle.digest('SHA-256', await asset.file.arrayBuffer());
    const sourceHash = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');

    // Windows WebView can accept HEVC while producing visibly incorrect playback.
    // FFmpeg decodes the source independently; AVC avoids that decoder
    // and preserves frame-accurate seeking. Keep full source resolution for exports.
    return {
      ...asset,
      videoDecodeFile: await createCompatibleFile(
        sourceHash,
        asset.filePath,
        track.displayWidth,
        track.displayHeight
      ),
    };
  } catch (error) {
    console.warn(`[VideoDecode] Could not prepare compatible playback for ${asset.name}:`, error);
    return asset;
  } finally {
    input.dispose();
  }
}
