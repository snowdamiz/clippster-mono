import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { decodePng, lumaStats } from '../lib/frame-scan.mjs';

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/** RGB PNG; each row uses filter `filters[y % filters.length]` applied to `rgb(x, y)`. */
function png(width, height, rgb, filters = [0]) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const stride = width * 3;
  const pixel = (x, y) => (x < 0 || y < 0 ? [0, 0, 0] : rgb(x, y));
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const filter = filters[y % filters.length];
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        const value = pixel(x, y)[c];
        const a = pixel(x - 1, y)[c];
        const b = pixel(x, y - 1)[c];
        const d = pixel(x - 1, y - 1)[c];
        const p = a + b - d;
        const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - d) ? a : Math.abs(p - b) <= Math.abs(p - d) ? b : d;
        const predicted = [0, a, b, (a + b) >> 1, paeth][filter];
        raw[y * (stride + 1) + 1 + x * 3 + c] = (value - predicted) & 0xff;
      }
    }
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('decodes every PNG row filter Chrome uses', () => {
  const rgb = (x, y) => [(x * 37 + y * 11) % 256, (x * 5 + y * 90) % 256, (x * y) % 256];
  const image = decodePng(png(19, 10, rgb, [0, 1, 2, 3, 4]));
  assert.equal(image.width, 19);
  assert.equal(image.channels, 3);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 19; x++) assert.deepEqual([...image.pixels.subarray((y * 19 + x) * 3, (y * 19 + x) * 3 + 3)], rgb(x, y));
});

test('measures mean, spread and a 16x9 thumbnail of luma', () => {
  const flat = lumaStats(decodePng(png(96, 54, () => [255, 255, 255])));
  assert.deepEqual([flat.mean, flat.std, flat.thumb.length, flat.thumb[0]], [255, 0, 144, 255]);
  const half = lumaStats(decodePng(png(96, 54, (x) => (x < 48 ? [0, 0, 0] : [255, 255, 255]))));
  assert.equal(half.mean, 127.5);
  assert.equal(half.std, 127.5);
  assert.equal(half.thumb[0], 0);
  assert.equal(half.thumb[15], 255);
});
