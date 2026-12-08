import assert from 'node:assert/strict';
import test from 'node:test';
import { frameObserver, looksLikeScreen, summarizeActivity } from '../lib/screen-activity.mjs';

const W = 640;
const H = 360;
const FPS = 10;
// An arrow pointer: dark body, light edge, tip at the top-left.
const ARROW = [
  '1........', '121......', '1221.....', '12221....', '122221...', '1222221..', '12222221.',
  '122222221', '1222211..', '12112221.', '1...1221.', '.....12..',
];

function scene({ pointer, dialog = false, typed = 0, scroll = 0 }) {
  const f = new Uint8Array(W * H).fill(28);
  const rect = (x, y, w, h, v) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx >= 0 && yy >= 0 && xx < W && yy < H) f[yy * W + xx] = v;
  };
  rect(0, 0, W, 24, 50); // title bar
  // A list panel whose stripes move when it scrolls.
  for (let y = 40; y < 340; y++) {
    const band = Math.floor((y + scroll) / 20) % 2;
    for (let x = 460; x < 620; x++) f[y * W + x] = band ? 70 : 40;
  }
  if (dialog) rect(330, 150, 160, 110, 120);
  for (let i = 0; i < typed; i++) rect(80 + i * 9, 300, 6, 9, 220);
  if (pointer) {
    ARROW.forEach((row, dy) => [...row].forEach((c, dx) => {
      if (c === '.') return;
      const x = Math.round(pointer.x) + dx;
      const y = Math.round(pointer.y) + dy;
      if (x < W && y < H) f[y * W + x] = c === '1' ? 250 : 5;
    }));
  }
  return f;
}

test('finds the click, typing, scroll and idle stretches in a synthetic recording', () => {
  const observer = frameObserver(W, H, FPS);
  const frames = [];
  const at = (t) => Math.round(t * FPS);
  for (let i = 0; i < at(7); i++) {
    const t = i / FPS;
    const u = Math.min(1, Math.max(0, (t - 1) / 0.6));
    const pointer = { x: 100 + (400 - 100) * u, y: 100 + (190 - 100) * u };
    frames.push(scene({
      pointer,
      dialog: t >= 2,
      typed: t >= 2.5 ? Math.min(12, Math.floor((t - 2.5) * 10) + 1) : 0,
      scroll: t >= 4 && t < 4.6 ? Math.round((t - 4) * 10) * 12 : t >= 4.6 ? 72 : 0,
    }));
  }
  frames.forEach((frame) => observer.push(frame));
  const { events, cursor } = summarizeActivity(observer.observed, { width: W, height: H, fps: FPS, duration: 7 });
  const of = (type) => events.filter((e) => e.type === type);

  assert.equal(of('click').length, 1, JSON.stringify(events));
  const [click] = of('click');
  assert.ok(Math.abs(click.time - 1.9) <= 0.15, String(click.time));
  assert.ok(Math.abs(click.x - 400 / W) < 0.03 && Math.abs(click.y - 190 / H) < 0.04, JSON.stringify(click));

  assert.equal(of('typing').length, 1, JSON.stringify(events));
  assert.ok(Math.abs(of('typing')[0].start - 2.5) <= 0.15 && Math.abs(of('typing')[0].end - 3.7) <= 0.25, JSON.stringify(of('typing')));

  assert.equal(of('scroll').length, 1, JSON.stringify(events));
  assert.ok(Math.abs(of('scroll')[0].start - 4.1) <= 0.15, JSON.stringify(of('scroll')));

  assert.ok(of('idle').some((e) => e.start >= 4.5 && e.end === 7), JSON.stringify(of('idle')));
  assert.ok(cursor.length >= 2);
  assert.equal(looksLikeScreen(observer.observed).screen, true);
});

test('busy footage is not mistaken for a screen recording', () => {
  const observed = Array.from({ length: 60 }, (_, i) => ({ time: i / 10, changed: 0.4, pointer: null, ui: null }));
  assert.equal(looksLikeScreen(observed).screen, false);
});
