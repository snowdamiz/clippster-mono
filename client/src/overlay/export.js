import { draw, pose, prepareScenes } from './render';
import { obsCollection, obsInstructions } from './obsPack';
import { renderLoop } from './webm';
import { writeBytesToDisk } from '@/utils/writeBytesToDisk';

export function pngBlob(el) {
  return new Promise((resolve, reject) =>
    el.toBlob((b) => (b ? resolve(b) : reject(Error('Failed to encode PNG'))), 'image/png')
  );
}
export async function saveBlob(blob, name, ext) {
  const base =
    name
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .slice(0, 120)
      .trim() || 'Overlay';
  return writeBytesToDisk(blob, base + '.' + ext, [{ name: ext.toUpperCase(), extensions: [ext] }]);
}
export async function renderPng(pack, s, t = 0, width = 1920) {
  await prepareScenes([s]);
  let el = document.createElement('canvas');
  el.width = width;
  el.height = (width * 9) / 16;
  draw(el, s, pack.k, pack.color, t, pack.handle);
  return el;
}
// Store compressed media directly and only hold one scene's CRC input in memory.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let j = 0; j < 8; j++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc32(data) {
  let crc = -1;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}
const u16 = (n) => new Uint8Array([n, n >>> 8]);
const u32 = (n) => new Uint8Array([n, n >>> 8, n >>> 16, n >>> 24]);
function createZip() {
  const entries = [],
    directory = [];
  let offset = 0;
  async function add(name, blob) {
    if (offset + blob.size > 0xffffffff)
      throw Error('Pack exceeds the 4 GB ZIP limit. Export fewer scenes at once.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const filename = new TextEncoder().encode(name);
    const shared = [
      u16(20),
      u16(0x800),
      u16(0),
      u16(0),
      u16(33),
      u32(crc32(bytes)),
      u32(bytes.length),
      u32(bytes.length),
      u16(filename.length),
      u16(0),
    ];
    const entry = new Blob([u32(0x04034b50), ...shared, filename, blob]);
    entries.push(entry);
    directory.push(
      new Blob([
        u32(0x02014b50),
        u16(20),
        ...shared,
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        filename,
      ])
    );
    offset += entry.size;
  }
  function finish() {
    const index = new Blob(directory);
    if (offset + index.size + 22 > 0xffffffff)
      throw Error('Pack exceeds the 4 GB ZIP limit. Export fewer scenes at once.');
    return new Blob(
      [
        ...entries,
        index,
        u32(0x06054b50),
        u32(0),
        u16(entries.length),
        u16(entries.length),
        u32(index.size),
        u32(offset),
        u16(0),
      ],
      { type: 'application/zip' }
    );
  }

  return { add, finish };
}

// Both formats use the same snapshot. Finish each encoder pair before starting the next scene.
export async function packScenes(pack, { signal, onProgress } = {}) {
  const zip = createZip();
  const scenes = [];
  const total = pack.scenes.length;
  if (!total) throw Error('Add a scene before exporting.');
  for (const [i, s] of pack.scenes.entries()) {
    signal?.throwIfAborted();
    const prefix =
      String(i + 1).padStart(2, '0') +
      '-' +
      (s.name
        .replace(/[^a-z0-9 _-]/gi, '_')
        .trim()
        .slice(0, 90) || 'Scene');
    const file = prefix + '.png';
    const animatedFile = pack.motion ? prefix + '.webm' : null;
    const report = (frame, count) =>
      onProgress?.(
        (i + frame / count) / total,
        'Scene ' + (i + 1) + ' of ' + total + ' · ' + s.name
      );
    report(0, 1);
    const canvas = await renderPng(pack, s);
    try {
      await zip.add(file, await pngBlob(canvas));
    } finally {
      canvas.width = 0;
    }
    signal?.throwIfAborted();
    if (animatedFile) {
      const loop = await renderLoop(pack, s, { signal, onFrame: report });
      signal?.throwIfAborted();
      await zip.add(animatedFile, loop);
    }
    signal?.throwIfAborted();
    scenes.push({
      name: s.name,
      file,
      animatedFile,
      sources: s.layers
        .filter((l) => l.frame && !l.bar && !l.hide)
        .map((l) => pose(l, 0))
        .map((l) => ({
          role: l.role || l.name,
          center: [l.x, l.y],
          width: (l.frame * l.z) / 100,
          height: (l.h * l.z) / 100,
          rotation: l.angle || 0,
        })),
    });
    report(1, 1);
  }
  const json = (data) => new Blob([JSON.stringify(data, null, 2)]);
  await zip.add('manifest.json', json({ width: 1920, height: 1080, scenes }));
  await zip.add('OBS Scene Collection.json', json(obsCollection(pack.title, scenes)));
  await zip.add('OBS Setup.txt', new Blob([obsInstructions(pack.motion)]));
  signal?.throwIfAborted();
  return zip.finish();
}
