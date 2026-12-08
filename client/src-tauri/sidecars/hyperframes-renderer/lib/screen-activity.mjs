// What happens in a screen recording, from pixels alone: where the pointer goes, clicks (the pointer
// rests, then the UI responds under it), typing bursts, scrolls, screen changes and idle stretches.
// Streams small grayscale frames from ffmpeg so long recordings never sit in memory.
// Coordinates are fractions of the frame (0–1); times are seconds.
import { spawn } from 'node:child_process';
import { ffmpegBin, probeVideo } from './video-frames.mjs';

const W = 640;
const DEFAULT_FPS = 10;
const PIXEL_DELTA = 18;
const BLOCK = 8;
const MAX_SECONDS = 2 * 60 * 60;

const round = (n, digits = 3) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Changed 8×8 blocks between two frames, grouped into connected regions. */
export function changedRegions(prev, cur, width, height) {
  const bw = Math.ceil(width / BLOCK);
  const bh = Math.ceil(height / BLOCK);
  const counts = new Uint16Array(bw * bh);
  let changedPixels = 0;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const brow = ((y / BLOCK) | 0) * bw;
    for (let x = 0; x < width; x++) {
      if (Math.abs(cur[row + x] - prev[row + x]) > PIXEL_DELTA) {
        counts[brow + ((x / BLOCK) | 0)]++;
        changedPixels++;
      }
    }
  }
  const seen = new Uint8Array(bw * bh);
  const regions = [];
  for (let i = 0; i < counts.length; i++) {
    if (seen[i] || counts[i] < 2) continue;
    const stack = [i];
    seen[i] = 1;
    let x0 = bw, y0 = bh, x1 = 0, y1 = 0, pixels = 0, blocks = 0;
    while (stack.length) {
      const k = stack.pop();
      const bx = k % bw;
      const by = (k / bw) | 0;
      x0 = Math.min(x0, bx); y0 = Math.min(y0, by); x1 = Math.max(x1, bx); y1 = Math.max(y1, by);
      pixels += counts[k];
      blocks++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = bx + dx;
        const ny = by + dy;
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const n = ny * bw + nx;
        if (!seen[n] && counts[n] >= 2) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    regions.push({
      x: x0 * BLOCK, y: y0 * BLOCK,
      w: Math.min(width, (x1 + 1) * BLOCK) - x0 * BLOCK,
      h: Math.min(height, (y1 + 1) * BLOCK) - y0 * BLOCK,
      pixels, blocks,
    });
  }
  return { regions, changed: changedPixels / (width * height) };
}

/** Standard deviation of a rectangle of a gray frame. */
function contrast(frame, width, { x, y, w, h }) {
  let sum = 0, squares = 0, n = 0;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const v = frame[yy * width + xx];
      sum += v; squares += v * v; n++;
    }
  const mean = sum / Math.max(1, n);
  return Math.sqrt(Math.max(0, squares / Math.max(1, n) - mean * mean));
}

/** Vertical shift that best explains a frame change (a scroll), or null. */
export function scrollShift(prev, cur, width, height, box) {
  const x0 = box.x, x1 = box.x + box.w;
  const y0 = Math.max(box.y, 0), y1 = Math.min(box.y + box.h, height);
  const error = (dy) => {
    let total = 0, n = 0;
    for (let y = Math.max(y0, y0 - dy); y < Math.min(y1, y1 - dy); y += 2) {
      const a = (y + dy) * width;
      const b = y * width;
      for (let x = x0; x < x1; x += 2) {
        total += Math.abs(cur[b + x] - prev[a + x]);
        n++;
      }
    }
    return n > 200 ? total / n : Infinity;
  };
  const still = error(0);
  let best = 0, bestError = still;
  // The content must still overlap itself by at least half the changed area.
  const reach = Math.min(Math.round(height * 0.45), Math.floor((y1 - y0) / 2));
  for (let dy = -reach; dy <= reach; dy += 4) {
    if (dy === 0) continue;
    const e = error(dy);
    if (e < bestError) { best = dy; bestError = e; }
  }
  for (let dy = best - 3; dy <= best + 3 && best !== 0; dy++) {
    if (dy === 0) continue;
    const e = error(dy);
    if (e < bestError) { best = dy; bestError = e; }
  }
  return best !== 0 && bestError < still * 0.45 && bestError < 8 ? best : null;
}

// A pointer's change region: the arrow, or its old and new spots merged while it moves.
const isPointerSized = (region, width) => region.w <= width * 0.07 && region.h <= width * 0.07 && region.blocks <= 20;

/**
 * Classify one frame pair. Returns the pointer's new position (when it moved) and any UI change
 * that is not the pointer, typed as `screen`, `scroll` or `change`.
 */
/** Tight box of the pixels that changed inside a region. */
function tightBox(prev, cur, width, r) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++)
      if (Math.abs(cur[y * width + x] - prev[y * width + x]) > PIXEL_DELTA) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Learn the pointer's look (pixels and mask) from a clean move: one blob gained, one lost. */
function learnPointer(prev, cur, width, gain, loss) {
  const box = tightBox(prev, cur, width, gain);
  if (!box || box.w < 4 || box.h < 6 || box.w > width * 0.04 || box.h > width * 0.05) return null;
  const pixels = new Uint8Array(box.w * box.h);
  const mask = new Uint8Array(box.w * box.h);
  let marked = 0;
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const i = (box.y + y) * width + box.x + x;
      pixels[y * box.w + x] = cur[i];
      if (Math.abs(cur[i] - prev[i]) > PIXEL_DELTA) { mask[y * box.w + x] = 1; marked++; }
    }
  return marked >= 12 && loss ? { w: box.w, h: box.h, pixels, mask, marked } : null;
}

/** Best match of the learned pointer inside the changed regions, as its top-left (the hotspot). */
function findPointer(frame, width, height, template, regions, limit = 22) {
  let best = null;
  for (const r of regions) {
    if (r.w > width * 0.25 || r.h > height * 0.25) continue;
    for (let y = Math.max(0, r.y - template.h); y <= Math.min(height - template.h, r.y + r.h); y++)
      for (let x = Math.max(0, r.x - template.w); x <= Math.min(width - template.w, r.x + r.w); x++) {
        let total = 0;
        for (let ty = 0; ty < template.h; ty++)
          for (let tx = 0; tx < template.w; tx++)
            if (template.mask[ty * template.w + tx]) total += Math.abs(frame[(y + ty) * width + x + tx] - template.pixels[ty * template.w + tx]);
        const score = total / template.marked;
        if (!best || score < best.score) best = { x, y, score, region: r };
      }
  }
  return best && best.score < limit ? best : null;
}

/**
 * Classify one frame pair. Returns the pointer's new position (when it moved) and any UI change
 * that is not the pointer, typed as `screen`, `scroll` or `change`.
 */
function classify(prev, cur, width, height, state) {
  const { regions, changed } = changedRegions(prev, cur, width, height);
  if (!regions.length) return { changed: 0, pointer: null, ui: null };
  const last = state.pointer;
  const pointerBlobs = regions.filter((r) => isPointerSized(r, width));
  let pointer = null;
  let pointerRegions = [];
  const scored = pointerBlobs.map((r) => ({ r, gain: contrast(cur, width, r) - contrast(prev, width, r) }));
  const gainers = scored.filter((b) => b.gain > 4).sort((a, b) => b.gain - a.gain);
  const losers = scored.filter((b) => b.gain < -4);
  if (!state.template && pointerBlobs.length === 2 && gainers.length === 1 && losers.length === 1)
    state.template = learnPointer(prev, cur, width, gainers[0].r, losers[0].r);
  if (state.template) {
    // Downscaled, the pointer blends with what is behind it, so allow a looser match next to
    // where it just was.
    const nearLast = last ? regions.filter((r) => Math.hypot(r.x + r.w / 2 - last.x, r.y + r.h / 2 - last.y) <= width * 0.15) : [];
    const found = findPointer(cur, width, height, state.template, regions) ?? (nearLast.length ? findPointer(cur, width, height, state.template, nearLast, 45) : null);
    if (found) {
      pointer = { x: found.x, y: found.y };
      const old = last && findPointer(prev, width, height, state.template, regions.filter((r) => r !== found.region));
      pointerRegions = regions.filter((r) => isPointerSized(r, width) && (r === found.region || (old && r === old.region) || (last && contains(r, last.x, last.y, 4))));
      if (!pointerRegions.includes(found.region) && isPointerSized(found.region, width)) pointerRegions.push(found.region);
    }
  }
  if (!pointer && pointerBlobs.length && pointerBlobs.length <= 4) {
    // Fallback before the pointer's look is known: a gaining blob paired with a losing one, or
    // one right next to where the pointer was, so typed words aren't taken for the pointer.
    const near = (r, limit) => last && Math.hypot(r.x + r.w / 2 - last.x, r.y + r.h / 2 - last.y) <= limit;
    for (const g of gainers) {
      const paired = losers.find((l) => Math.hypot(l.r.x - g.r.x, l.r.y - g.r.y) <= width * 0.3 && (!last || near(l.r, width * 0.08)));
      if (paired || near(g.r, width * 0.08) || (!last && losers.length)) {
        pointer = { x: g.r.x + 2, y: g.r.y + 2 };
        pointerRegions = [g.r, ...(paired ? [paired.r] : [])];
        break;
      }
    }
  }
  // Tiny changes right at the pointer (settling, a press effect) belong to the pointer, and a
  // pointer that hasn't really moved is not a move.
  if (last) {
    for (const r of regions)
      if (isPointerSized(r, width) && !pointerRegions.includes(r) && Math.hypot(r.x + r.w / 2 - last.x, r.y + r.h / 2 - last.y) <= width * 0.05)
        pointerRegions.push(r);
    if (pointer && Math.hypot(pointer.x - last.x, pointer.y - last.y) <= 8) pointer = null;
  }
  const others = regions.filter((r) => !pointerRegions.includes(r));
  let ui = null;
  if (others.length) {
    const box = others.reduce(
      (acc, r) => ({ x0: Math.min(acc.x0, r.x), y0: Math.min(acc.y0, r.y), x1: Math.max(acc.x1, r.x + r.w), y1: Math.max(acc.y1, r.y + r.h), pixels: acc.pixels + r.pixels }),
      { x0: width, y0: height, x1: 0, y1: 0, pixels: 0 }
    );
    const rect = { x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 };
    const area = (rect.w * rect.h) / (width * height);
    let kind = 'change';
    if (area >= 0.03 && rect.h >= height * 0.15) {
      const dy = scrollShift(prev, cur, width, height, rect);
      kind = dy != null ? 'scroll' : box.pixels / (width * height) >= 0.12 ? 'screen' : 'change';
    }
    ui = { kind, rect, area, pixels: box.pixels / (width * height), regions: others.length };
  }
  return { changed, pointer, ui };
}

const norm = (rect, width, height) => ({
  x: round(rect.x / width), y: round(rect.y / height), w: round(rect.w / width), h: round(rect.h / height),
});
const contains = (rect, x, y, pad) => x >= rect.x - pad && x <= rect.x + rect.w + pad && y >= rect.y - pad && y <= rect.y + rect.h + pad;

/**
 * Turn per-frame observations into events. Exported for tests.
 * `frames`: [{ time, changed, pointer: {x,y}|null, ui: {kind, rect, area}|null }] in frame pixels.
 */
export function summarizeActivity(frames, { width, height, fps, duration }) {
  const step = 1 / fps;
  const events = [];
  const cursor = [];
  let lastPointer = null; // { x, y, time }
  let typing = null;
  let scroll = null;
  let idleStart = 0;
  let lastCursorSample = -Infinity;
  let lastChange = null;

  const flushTyping = () => {
    if (typing && typing.count >= 4 && typing.end - typing.start >= 0.6)
      events.push({ type: 'typing', start: round(typing.start, 2), end: round(typing.end + step, 2), box: norm(typing.rect, width, height) });
    typing = null;
  };
  const flushScroll = () => {
    if (scroll) events.push({ type: 'scroll', start: round(scroll.start, 2), end: round(scroll.end + step, 2), box: norm(scroll.rect, width, height) });
    scroll = null;
  };
  const flushIdle = (time) => {
    if (time - idleStart >= 1.5) events.push({ type: 'idle', start: round(idleStart, 2), end: round(time, 2) });
  };

  for (const frame of frames) {
    const { time, pointer, ui } = frame;
    if (pointer) {
      lastPointer = { x: pointer.x, y: pointer.y, time };
      if (time - lastCursorSample >= 0.25) {
        cursor.push({ time: round(time, 2), x: round(pointer.x / width), y: round(pointer.y / height) });
        lastCursorSample = time;
      }
    }
    if (frame.changed === 0) continue;
    flushIdle(time - step);
    idleStart = time;
    if (!ui) continue;

    // Small changes repeating along one line, with the pointer still: typing.
    const small = ui.kind === 'change' && ui.rect.h <= height * 0.08 && ui.area <= 0.03;
    if (small && !pointer) {
      const near = typing && time - typing.end <= 0.8 && Math.abs(ui.rect.y - typing.rect.y) <= height * 0.12 && Math.abs(ui.rect.x - (typing.rect.x + typing.rect.w)) <= width * 0.25;
      if (near) {
        const r = typing.rect;
        typing.rect = { x: Math.min(r.x, ui.rect.x), y: Math.min(r.y, ui.rect.y), w: Math.max(r.x + r.w, ui.rect.x + ui.rect.w) - Math.min(r.x, ui.rect.x), h: Math.max(r.y + r.h, ui.rect.y + ui.rect.h) - Math.min(r.y, ui.rect.y) };
        typing.end = time;
        typing.count++;
      } else {
        flushTyping();
        typing = { start: time, end: time, rect: ui.rect, count: 1 };
      }
    } else if (typing && time - typing.end > 0.8) flushTyping();

    if (ui.kind === 'scroll') {
      if (scroll && time - scroll.end <= 0.5) {
        scroll.end = time;
        const r = scroll.rect;
        scroll.rect = { x: Math.min(r.x, ui.rect.x), y: Math.min(r.y, ui.rect.y), w: Math.max(r.x + r.w, ui.rect.x + ui.rect.w) - Math.min(r.x, ui.rect.x), h: Math.max(r.y + r.h, ui.rect.y + ui.rect.h) - Math.min(r.y, ui.rect.y) };
      } else {
        flushScroll();
        scroll = { start: time, end: time, rect: ui.rect };
      }
      continue;
    }
    if (scroll && time - scroll.end > 0.5) flushScroll();

    // The pointer came to rest and the UI changed under it (or the whole screen changed): a click.
    const rested = lastPointer && !pointer && time - lastPointer.time >= 0.15 && time - lastPointer.time <= 1.5;
    const under = lastPointer && (ui.kind === 'screen' || contains(ui.rect, lastPointer.x, lastPointer.y, width * 0.06));
    const meaningful = ui.kind === 'screen' || ui.area >= 0.002;
    const recentClick = events.findLast((e) => e.type === 'click');
    if (rested && under && meaningful && !(recentClick && time - recentClick.time < 0.6) && !(small && typing && typing.count > 1)) {
      events.push({ type: 'click', time: round(time - step, 2), x: round(lastPointer.x / width), y: round(lastPointer.y / height), response: ui.kind });
    }
    const clicked = events.at(-1)?.type === 'click' && events.at(-1).time >= round(time - step, 2);
    if (ui.kind === 'screen') events.push({ type: 'screen', time: round(time, 2), box: norm(ui.rect, width, height) });
    else if (!clicked && !small && ui.area >= 0.05 && !(lastChange && time - lastChange < 0.5))
      events.push({ type: 'change', time: round(time, 2), box: norm(ui.rect, width, height) });
    if (ui.area >= 0.05) lastChange = time;
  }
  flushTyping();
  flushScroll();
  flushIdle(duration);
  // A text box growing while you type is not a scroll.
  const typed = events.filter((e) => e.type === 'typing');
  const scrolls = events.filter((e) => e.type === 'scroll');
  const kept = events.filter(
    (e) =>
      !(e.type === 'scroll' && e.end - e.start < 0.3 && typed.some((t) => e.start < t.end && e.end > t.start)) &&
      !(e.type === 'change' && scrolls.some((r) => e.time >= r.start && e.time <= r.end))
  );
  events.length = 0;
  events.push(...kept);
  events.sort((a, b) => (a.time ?? a.start) - (b.time ?? b.start));
  return { events, cursor };
}

/** Whether the footage looks like a screen recording: mostly still frames with local changes. */
export function looksLikeScreen(frames) {
  if (frames.length < 10) return { screen: false, stillShare: 0 };
  const still = frames.filter((f) => f.changed < 0.01).length / frames.length;
  const busy = frames.filter((f) => f.changed > 0.25).length / frames.length;
  return { screen: still >= 0.55 && busy <= 0.2, stillShare: round(still, 2) };
}

/** Feed frames one at a time; returns the observations summarizeActivity expects. */
export function frameObserver(width, height, fps, start = 0) {
  const state = { pointer: null, template: null };
  const observed = [];
  let prev = null;
  let index = 0;
  return {
    observed,
    push(cur) {
      if (prev) {
        const result = classify(prev, cur, width, height, state);
        if (result.pointer) state.pointer = result.pointer;
        observed.push({ time: start + index / fps, ...result });
      }
      prev = cur;
      index++;
    },
  };
}

/** Analyze a recording. Returns { screen, stillShare, fps, duration, events, cursor, counts }. */
export async function screenActivity({ path, fps = DEFAULT_FPS, start = 0, duration }, { signal } = {}) {
  const info = await probeVideo(path, { signal });
  const width = W;
  const height = Math.max(2, Math.round((W * info.height) / info.width / 2) * 2);
  const span = Math.min(duration ?? info.duration - start, MAX_SECONDS);
  const args = ['-nostdin', '-v', 'error'];
  if (start) args.push('-ss', String(start));
  args.push('-t', String(span), '-i', path, '-an', '-vf', `fps=${fps},scale=${width}:${height}:flags=area,format=gray`, '-f', 'rawvideo', 'pipe:1');

  const size = width * height;
  const observer = frameObserver(width, height, fps, start);
  let pending = Buffer.alloc(0);
  await new Promise((resolve, reject) => {
    const child = spawn(ffmpegBin(), args, { signal, windowsHide: true });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr = (stderr + d).slice(-4000)));
    child.stdout.on('data', (chunk) => {
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= size) {
        observer.push(Uint8Array.from(pending.subarray(0, size)));
        pending = pending.subarray(size);
      }
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(stderr.trim() || `ffmpeg exited with ${code}`))));
  });

  const kind = looksLikeScreen(observer.observed);
  const { events, cursor } = summarizeActivity(observer.observed, { width, height, fps, duration: start + span });
  const counts = {};
  for (const event of events) counts[event.type] = (counts[event.type] ?? 0) + 1;
  return { ...kind, fps, start, duration: round(span, 2), events, cursor, counts };
}
