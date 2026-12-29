import { readTextFile } from '@tauri-apps/plugin-fs';

type Cube = ReturnType<typeof parseCube>;
const cache = new Map<string, Promise<Cube>>();

export function parseCube(text: string) {
  let size = 0, min = [0, 0, 0], max = [1, 1, 1];
  const entries: number[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [key, ...values] = line.split('#')[0].trim().split(/\s+/);
    if (!key || key === 'TITLE') continue;
    if (key === 'LUT_3D_SIZE') size = Number(values[0]);
    else if (key === 'DOMAIN_MIN') min = values.map(Number);
    else if (key === 'DOMAIN_MAX') max = values.map(Number);
    else if (values.length === 2) entries.push(Number(key), ...values.map(Number));
    else throw new Error('Unsupported LUT format');
  }
  if (!Number.isInteger(size) || size < 2 || entries.length !== 3 * size ** 3 ||
      min.length !== 3 || max.length !== 3 || !entries.every(Number.isFinite) ||
      min.some((v, i) => !(max[i] > v))) throw new Error('Invalid 3D LUT');
  return { size, min, max, data: Float32Array.from(entries) };
}

export function grade(pixels: Uint8ClampedArray, cube: Cube) {
  const { size, min, max, data } = cube;
  const stride = size * 3, plane = stride * size;
  const coord = (n: number, c: number) => Math.max(0, Math.min(1, (n / 255 - min[c]) / (max[c] - min[c]))) * (size - 1);
  for (let p = 0; p < pixels.length; p += 4) {
    if (!pixels[p+3]) continue;
    const r = coord(pixels[p], 0), g = coord(pixels[p+1], 1), b = coord(pixels[p+2], 2);
    const x = Math.min(size-2, Math.floor(r)), y = Math.min(size-2, Math.floor(g)), z = Math.min(size-2, Math.floor(b));
    const u = r-x, v = g-y, w = b-z;
    for (let c = 0; c < 3; c++) {
      const i = x*3 + y*stride + z*plane + c;
      const a = data[i]*(1-u) + data[i+3]*u;
      const d = data[i+stride]*(1-u) + data[i+stride+3]*u;
      const j = i+plane;
      const e = data[j]*(1-u) + data[j+3]*u;
      const f = data[j+stride]*(1-u) + data[j+stride+3]*u;
      pixels[p+c] = 255 * (((1-v)*a + v*d)*(1-w) + ((1-v)*e + v*f)*w);
    }
  }
}

export async function applyLut(ctx: OffscreenCanvasRenderingContext2D, path: string) {
  if (!cache.has(path)) cache.set(path, readTextFile(path).then(parseCube).catch(error => {
    cache.delete(path);
    throw error;
  }));
  const cube = await cache.get(path)!;
  const frame = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  grade(frame.data, cube);
  ctx.putImageData(frame, 0, 0);
}
