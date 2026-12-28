import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { packScenes } from './export';
import { renderLoop } from './webm';

vi.mock('./webm', () => ({ renderLoop: vi.fn() }));
vi.mock('./render', () => ({
  draw: vi.fn(),
  prepareScenes: vi.fn(),
  pose: (layer: unknown) => layer,
}));

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({ toBlob: (done: (blob: Blob) => void) => done(new Blob(['still'])) }),
  });
  vi.mocked(renderLoop).mockResolvedValue(new Blob(['loop']));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

// Inspect the stored ZIP entries without depending on a platform unzip utility.
async function entries(blob: Blob) {
  const data = new DataView(await blob.arrayBuffer());
  const read = (offset: number, size: number) =>
    new TextDecoder().decode(new Uint8Array(data.buffer, offset, size));
  const files = new Map<string, string>();
  let pos = 0;
  while (data.getUint32(pos, true) === 0x04034b50) {
    const size = data.getUint32(pos + 18, true);
    const length = data.getUint16(pos + 26, true);
    const name = read(pos + 30, length);
    pos += 30 + length + data.getUint16(pos + 28, true);
    files.set(name, read(pos, size));
    pos += size;
  }
  const end = data.byteLength - 22;
  expect(data.getUint32(end, true)).toBe(0x06054b50);
  expect(data.getUint32(end + 16, true)).toBe(pos);
  expect(data.getUint16(end + 10, true)).toBe(files.size);
  return files;
}

const scenes = [
  { name: 'A/B', layers: [{ frame: 640, h: 360, z: 50, x: 400, y: 220, name: 'Camera' }] },
  {
    name: 'A/B',
    layers: [
      { frame: 320, hide: true },
      { frame: 600, bar: true },
    ],
  },
];

it.each([true, false])(
  'bundles every scene with portable OBS sources for motion=%s',
  async (motion) => {
    const progress = vi.fn();
    const files = await entries(
      await packScenes({ title: 'Channel', scenes, motion }, { onProgress: progress })
    );
    expect(progress.mock.calls[progress.mock.calls.length - 1][0]).toBe(1);
    expect(files.size).toBe(motion ? 7 : 5);
    expect(renderLoop).toHaveBeenCalledTimes(motion ? 2 : 0);
    expect(files.get('OBS Setup.txt')).toContain('Scene Collection > Import');
    const manifest = JSON.parse(files.get('manifest.json')!);
    expect(manifest.scenes[0].sources).toEqual([
      { role: 'Camera', width: 320, height: 180, center: [400, 220], rotation: 0 },
    ]);
    expect(manifest.scenes[1].sources).toEqual([]);
    const obs = JSON.parse(files.get('OBS Scene Collection.json')!);
    expect(obs.current_scene).toBe(obs.scene_order[0].name);
    expect(obs.scene_order[0].name).not.toBe(obs.scene_order[1].name);
    for (const i of [0, 1]) {
      const prefix = '0' + (i + 1) + '-A_B';
      const file = prefix + '.png';
      const animatedFile = motion ? prefix + '.webm' : null;
      expect(manifest.scenes[i]).toMatchObject({ file, animatedFile });
      expect(files.get(file)).toBe('still');
      const [source, scene] = obs.sources.slice(i * 2);
      expect(scene.name).toBe(obs.scene_order[i].name);
      expect(scene.settings.items[0]).toMatchObject({
        source_uuid: source.uuid,
        name: source.name,
        visible: true,
        locked: true,
      });
      if (animatedFile) {
        expect(files.get(animatedFile)).toBe('loop');
        expect(source).toMatchObject({
          id: 'ffmpeg_source',
          settings: {
            local_file: './' + animatedFile,
            looping: true,
            is_local_file: true,
            hw_decode: false,
          },
        });
      } else {
        expect(source).toMatchObject({ id: 'image_source', settings: { file: './' + file } });
      }
    }
  }
);

it('stops before rendering another scene if cancelled during a loop', async () => {
  const controller = new AbortController();
  vi.mocked(renderLoop).mockImplementationOnce(async () => {
    controller.abort();
    return new Blob();
  });
  await expect(
    packScenes({ title: 'Test', scenes, motion: true }, { signal: controller.signal })
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(renderLoop).toHaveBeenCalledTimes(1);
});

it('does not silently return a partial ZIP after an encoder failure', async () => {
  vi.mocked(renderLoop).mockRejectedValueOnce(new Error('VP9 unavailable'));
  await expect(packScenes({ title: 'Test', scenes, motion: true })).rejects.toThrow(
    'VP9 unavailable'
  );
});
