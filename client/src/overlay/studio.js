import { draw, pose } from './render';

// Resolve both source positions and artwork at the same frame time.
export function studioSource(p, scene, slots) {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  const origin = performance.now();
  let time = 0,
    rendered = false,
    scale = 1,
    dx = 0,
    dy = 0;
  return {
    begin(w, h) {
      scale = Math.min(w / 1920, h / 1080);
      dx = (w - 1920 * scale) / 2;
      dy = (h - 1080 * scale) / 2;
      time = p.motion ? ((performance.now() - origin) % 10000) / 10000 : 0;
    },
    assigned(kind) {
      return !!slots[kind];
    },
    place(ctx, kind) {
      if (!slots[kind]) return null;
      const l = pose(slots[kind], time * 10);
      const w = ((l.frame * l.z) / 100) * scale,
        h = ((l.h * l.z) / 100) * scale;
      ctx.translate(dx + l.x * scale, dy + l.y * scale);
      ctx.rotate((l.angle * Math.PI) / 180);
      if (l.style === 'Round') {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, (35 * l.z * scale) / 100);
        ctx.clip();
      }
      return { x: -w / 2, y: -h / 2, width: w, height: h };
    },
    composite(ctx) {
      if (!rendered || p.motion) {
        draw(canvas, scene, p.k, p.color, time, p.handle);
        rendered = true;
      }
      ctx.drawImage(canvas, dx, dy, 1920 * scale, 1080 * scale);
    },
  };
}
