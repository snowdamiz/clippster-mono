/* One film, two framings. Everything is placed on absolute film time, 120 BPM: a beat is 0.5 s, a bar is 2 s. */
window.buildFilm = function ({ id, W, H, vertical }) {
  const V = !!vertical, D = 40, $ = (q) => document.querySelector(q), root = $('#root'), tl = gsap.timeline({ paused: true });
  const E = window.EVENTS, ev = (t, k, f) => E[t].events.filter((e) => e.kind === k && (!f || f(e))), region = (t, n, last) => { const r = ev(t, 'region', (e) => e.name === n); return r[last ? r.length - 1 : 0].box; };
  const T = { podcast: 6, director: 20, sixA: 3.7, sixB: 27 }, OUT = 'power4.out', IO = 'power3.inOut', bB = ev('sixteen', 'B')[0].t;
  const el = (cls, html = '', par = root, idn) => { const d = document.createElement('div'); d.className = cls; if (idn) d.id = idn; d.innerHTML = html; par.append(d); return d; };
  const px = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === 'number' && !['opacity', 'zIndex', 'fontWeight', 'lineHeight'].includes(k) ? o[k] + 'px' : o[k]; return e; };
  let vid = 0; const video = (par, src, start, dur, from = 0) => { const v = document.getElementById('v' + ++vid) || document.createElement('video'); /* baked tags let Hyperframes see every clip before scripts run */ if (v.getAttribute('src') !== src) v.src = src; Object.assign(v, { id: 'v' + vid, muted: true, playsInline: true, preload: 'auto' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.dataset.start = start; v.dataset.duration = dur; v.dataset.mediaStart = +from.toFixed(4); v.dataset.trackIndex = vid; par.append(v); return v; };
  const cam = (c) => `assets/footage/${c}.mp4`, ST = window.STARTS, atEvent = (c, e) => e - ST[c] / 30;

  /* ---------- background */
  const g1 = px(el('glow'), { width: W * 1.1, height: W * .8, left: -W * .3, top: -W * .35, background: 'radial-gradient(closest-side,#0d3a5266,#0000)' }), g2 = px(el('glow'), { width: W, height: W * .7, left: W * .35, top: H * .55, background: 'radial-gradient(closest-side,#0e2f4a55,#0000)' });
  tl.fromTo(g1, { x: 0 }, { x: W * .18, duration: D, ease: 'none' }, 0).fromTo(g2, { x: 0 }, { x: -W * .2, duration: D, ease: 'none' }, 0);

  /* ---------- the app plane. `view` is the window it is seen through (full frame, or a band in 9:16) */
  const vw = V ? { x: 0, y: 590, w: 1080, h: 960 } : { x: 0, y: 0, w: W, h: H };
  const view = px(el('', '', root, 'view'), { left: vw.x, top: vw.y, width: vw.w, height: vw.h }), stage = el('', '', view, 'stage'), shell = el('', '', stage, 'shell');
  if (V) view.style.webkitMaskImage = 'linear-gradient(#0000,#000 36px,#000 calc(100% - 36px),#0000)';
  /* camera: put UI point (u,v) at view point (ax,ay) with the UI drawn s times 1920 wide */
  const at = (u, v, s, ax = .5, ay = .5) => ({ x: ax * vw.w - u * 1920 * s, y: ay * vw.h - v * 1080 * s, scale: s });
  const go = (t, d, p, ease = IO) => tl.to(stage, { ...p, duration: d, ease }, t);
  const grid = region('sixteen', 'grid'), gcx = grid.x + grid.w / 2, gcy = grid.y + grid.h / 2, full = V ? vw.h / (grid.h * 1080) : W / (grid.w * 1920);
  const HOME = V ? at(.497, .505, .94, .5, .5) : at(.5, .5, .9, .5, .592);

  /* ---------- UI takes */
  const take = (n, start, dur, from = 0) => { const b = px(el('abs', '', shell), { width: '100%', height: '100%' }); video(b, `assets/ui/${n}.mp4`, start, dur, from); return b; };
  const uA = take('sixteen', T.sixA, 2.5), uP = take('podcast', T.podcast, 14.35), uD = take('director', T.director, 7.4), uB = take('sixteen', T.sixB, 5.75, bB);
  gsap.set([uP, uD, uB], { opacity: 0 }); tl.to(uP, { opacity: 1, duration: .16, ease: 'none' }, 6.02).to(uD, { opacity: 1, duration: .16, ease: 'none' }, 20.02).to(uB, { opacity: 1, duration: .16, ease: 'none' }, 27.02);
  tl.set(uA, { opacity: 0 }, 6.19).set(uP, { opacity: 0 }, 20.19).set(uD, { opacity: 0 }, 27.19);

  /* ---------- scene 1: feeds multiply, then turn out to be the grid inside the editor */
  const EV0 = 8.7, ORDER = window.CAMS, gw = grid.w * 1920, gh = grid.h * 1080, L = [['gameplay'], ['gameplay', 'facecam'], ['host', 'guest', 'gameplay', 'facecam'], ['host', 'guest', 'duo', 'gameplay', 'facecam', 'facecam2', 'overhead', 'jib', 'desk'], ORDER], tiles = {}, focus = { reaction: '24%', wide: '28%', left: '40%', right: '30%', desk: '30%', backstage: '72%', profile: '46%' };
  /* 16:9 — the grid lives inside the app plane and the camera pulls back from it. 9:16 — tiles re-crop to fill the phone, then fly into the app's grid. */
  const hg = V ? px(el('abs', '', root, 'hookgrid'), { width: W, height: H }) : px(el('abs', '', stage, 'hookgrid'), { left: grid.x * 1920, top: grid.y * 1080, width: gw, height: gh });
  ORDER.forEach((c, i) => { const d = px(el('tile', '', hg), { width: V ? W : gw, height: V ? H : gh, zIndex: c === 'gameplay' ? 1 : 2 + i }); tiles[c] = d; const born = [0, .5, 1, 1.5, 2][L.findIndex((l) => l.includes(c))]; const v = video(d, cam(c), Math.max(0, born - .02), 4.72 - born, atEvent(c, EV0 + Math.max(0, born - .02))); if (V && focus[c]) v.style.objectPosition = focus[c] + ' 50%'; gsap.set(d, { opacity: c === 'gameplay' ? 1 : 0 }); });
  const cell = V ? (step, i) => { const n = [1, 1, 2, 3, 4][step], m = [1, 2, 2, 3, 4][step]; return { x: (i % n) * W / n, y: Math.floor(i / n) * H / m, width: W / n + .5, height: H / m + .5 }; } : (step, i) => { const n = [1, 2, 2, 3, 4][step]; return step === 1 ? { x: i * gw / 2, y: gh / 4, scale: .5 } : { x: (i % n) * gw / n, y: Math.floor(i / n) * gh / n, scale: 1 / n }; };
  const place = (step, t, d) => { const l = L[step], n = [1, 2, 2, 3, 4][step]; l.forEach((c, i) => { const p = cell(step, i); if (L[step - 1].includes(c)) return tl.to(tiles[c], { ...p, duration: d, ease: 'expo.out' }, t); const dl = .035 * (i % n) + .02 * Math.floor(i / n), w = V ? p.width : gw * p.scale, h = V ? p.height : gh * p.scale, cx = V ? W : gw, cy = V ? H : gh, from = { opacity: 0, x: p.x + (p.x + w / 2 - cx / 2) * .34 + w * .09, y: p.y + (p.y + h / 2 - cy / 2) * .34 + h * .09, ...(V ? { width: w * .82, height: h * .82 } : { scale: p.scale * .82 }) }; tl.fromTo(tiles[c], from, { ...p, duration: d, ease: OUT }, t + dl).to(tiles[c], { opacity: 1, duration: .12, ease: 'none' }, t + dl); }); };
  if (V) tl.fromTo(tiles.gameplay, { x: -W * .03, y: -H * .03, width: W * 1.06, height: H * 1.06 }, { x: 0, y: 0, width: W, height: H, duration: .5, ease: 'power2.out' }, 0); else tl.fromTo(tiles.gameplay, { x: -gw * .03, y: -gh * .03, scale: 1.06 }, { x: 0, y: 0, scale: 1, duration: .5, ease: 'power2.out' }, 0);
  place(1, .5, .42); place(2, 1, .42); place(3, 1.5, .44); place(4, 2, .55);
  if (V) { gsap.set(stage, { ...HOME }); gsap.set(view, { opacity: 0 }); tl.to(view, { opacity: 1, duration: .3 }, 3.95); ORDER.forEach((c, i) => tl.to(tiles[c], { x: vw.x + HOME.x + (grid.x * 1920 + (i % 4) * gw / 4) * HOME.scale, y: vw.y + HOME.y + (grid.y * 1080 + Math.floor(i / 4) * gh / 4) * HOME.scale, width: gw / 4 * HOME.scale, height: gh / 4 * HOME.scale, duration: .8, ease: 'expo.inOut' }, 3.66 + .008 * i)); tl.to(hg, { opacity: 0, duration: .18, ease: 'none' }, 4.5); }
  else { gsap.set(stage, at(gcx, gcy, full)); gsap.set(shell, { opacity: 0 }); tl.set(shell, { opacity: 1 }, 3.72); tl.fromTo(stage, at(gcx, gcy, full), { ...at(gcx, gcy, full * 1.035), duration: 1.25, ease: 'sine.inOut' }, 2.4); go(3.72, 1.0, HOME, 'expo.inOut'); tl.to(hg, { opacity: 0, duration: .22, ease: 'none' }, 4.16); }

  /* ---------- copy */
  const scr = (o, bg) => px(el('scrim'), { ...o, background: bg });
  const head = (lines, o, sub) => px(el('head', lines.map((l) => `<span class="ln"><span class="in">${l}</span></span>`).join('') + (sub ? `<span class="sub">${sub}</span>` : '')), o);
  const show = (h, a, b, st = .07) => { const ins = h.querySelectorAll('.in'), s = h.querySelector('.sub'); tl.set(h, { opacity: 1 }, a).fromTo(ins, { yPercent: 108, rotate: 1.4 }, { yPercent: 0, rotate: 0, duration: .6, ease: 'expo.out', stagger: st }, a); if (s) tl.fromTo(s, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .5, ease: OUT }, a + .22); if (b) { tl.to(ins, { yPercent: -135, duration: .32, ease: 'power3.in', stagger: .03 }, b - .34); if (s) tl.to(s, { opacity: 0, duration: .22 }, b - .34); tl.set(h, { opacity: 0 }, b); } return h; };
  const strip = V ? { left: 72, top: 208, fontSize: 108 } : { left: 96, top: 18, fontSize: 78 }, side = V ? { left: 72, top: 270, fontSize: 118 } : { left: 128, top: 200, fontSize: 122 }, foot = V ? { left: 72, top: 280, fontSize: 118 } : { left: 96, top: 930, fontSize: 88 };
  const hookS = scr({ inset: 0 }, V ? 'radial-gradient(ellipse 90% 30% at 50% 50%,#05070ad9,#05070a66 60%,#05070a00)' : 'radial-gradient(ellipse 62% 46% at 50% 50%,#05070acc,#05070a55 60%,#05070a00)');
  const hookT = V ? { left: 0, width: W, top: 868, fontSize: 160, textAlign: 'center' } : { left: 0, width: W, top: 420, fontSize: 224, textAlign: 'center' };
  tl.to(hookS, { opacity: 1, duration: .3 }, 2.0).to(hookS, { opacity: 0, duration: .4 }, 3.75);
  show(head(['16 cameras.'], hookT), 2.04, 3.02); show(head(['One timeline.'], hookT), 3.0, 4.08);
  { const h = head(V ? ['Clippster', 'Multicam'] : ['Clippster Multicam'], V ? { left: 72, top: 270, fontSize: 132 } : { left: 0, width: W, textAlign: 'center', top: 60, fontSize: 88 }); const i = head(['<span class="eyebrow">Introducing</span>'], V ? { left: 76, top: 205, fontSize: 46 } : { left: 0, width: W, textAlign: 'center', top: 24, fontSize: 30 }); show(i, 4.5, 6.6); show(h, 4.62, 6.62); }

  /* ---------- pointer: positions come from the captured element boxes */
  const cur = el('', '<svg viewBox="0 0 30 36" width="30" height="36"><path d="M4 3v25l6.6-6 4.2 9.6 4.6-2-4.2-9.4 9-.6z" fill="#fff" stroke="#0a0c10" stroke-width="1.8" stroke-linejoin="round"/></svg>', stage, 'cur');
  const ptr = (b, fx = .5, fy = .5) => ({ x: (b.x + b.w * fx) * 1920 - 4, y: (b.y + b.h * fy) * 1080 - 3 });
  const clicks = [...ev('podcast', 'click').map((e) => ({ ...e, t: e.t + T.podcast })), ...ev('director', 'click').map((e) => ({ ...e, t: e.t + T.director }))];
  const moves = { multicam: .42, pick0: .4, pick1: .22, pick2: .22, pick3: .22, sync: .62, create: .62, director: .2, analyze: .7, apply: .6 };
  gsap.set(cur, { x: 620, y: 560 });
  for (const c of clicks) { const d = moves[c.label] ?? .5, p = ptr(c.box, c.label === 'sync' || c.label === 'create' || c.label === 'apply' || c.label === 'analyze' ? .62 : .5, .55); tl.to(cur, { x: p.x, duration: d, ease: 'power3.inOut' }, c.t - d - .04).to(cur, { y: p.y, duration: d, ease: 'power2.inOut' }, c.t - d - .04).to(cur, { scale: .84, duration: .07, ease: 'power2.in' }, c.t - .05).to(cur, { scale: 1, duration: .25, ease: 'power2.out' }, c.t + .03); const r = el('ring', '', stage); gsap.set(r, { x: p.x + 4, y: p.y + 3, opacity: 0 }); tl.fromTo(r, { scale: .25, opacity: .9 }, { scale: 1, opacity: 0, duration: .5, ease: 'power2.out', immediateRender: false }, c.t); }
  const pt = (a, b) => tl.to(cur, { opacity: 1, duration: .15 }, a).to(cur, { opacity: 0, duration: .2 }, b); pt(6.02, 9.6); pt(10.85, 11.95); tl.set(cur, { x: 1500, y: 260 }, 19.6); pt(20.02, 21.9); pt(23.7, 24.9);

  /* ---------- scene 2: choose sources */
  const pgrid = region('podcast', 'grid', true);
  go(6.35, .9, V ? at(.262, .30, 1.1, .5, .47) : at(.262, .33, 1.72, .5, .5)); go(7.3, 1.1, V ? at(.268, .31, 1.13, .5, .47) : at(.275, .325, 1.8, .5, .5), 'sine.inOut');

  /* ---------- scene 3: sync */
  const sideS = scr(V ? { left: 0, top: 0, width: 1, height: 1 } : { inset: 0 }, V ? 'none' : 'linear-gradient(90deg,#07090c 0%,#07090cf8 46%,#07090cd8 56%,#07090c00 62.5%)');
  const right = V ? at(.896, .285, 2.25, .5, .5) : at(.895, .335, 1.75, .815, .48);
  go(8.05, .82, right); if (!V) go(8.9, 2.05, at(.895, .335, 1.81, .815, .48), 'sine.inOut'); tl.to(sideS, { opacity: 1, duration: .34, ease: 'power2.out' }, 8.02).to(sideS, { opacity: 0, duration: .5, ease: 'power2.inOut' }, 10.95);
  show(head(['Sync every angle.'], { ...side, top: V ? 300 : 118, fontSize: V ? 118 : 116 }, 'Automatic waveform matching.'), 8.3, 11.0);
  { const q = V ? .55 : 0; if (V) { const ws = scr({ left: 0, top: 1040, width: W, height: 540 }, 'linear-gradient(#07090c00,#07090cf5 28%,#07090c)'); tl.to(ws, { opacity: 1, duration: .3 }, 9.0).to(ws, { opacity: 0, duration: .22 }, 11.0); go(9.0, .5, at(.896, .15, 2.25, .5, .06)); } const wx = V ? 72 : 128, wy = V ? 1236 : 400, rw = V ? 936 : 960, rh = V ? 78 : 128, box = px(el('', '', root, 'waves'), { left: wx, top: wy, width: rw, height: rh * 4 }); const labs = { host: 'Host', guest: 'Guest', duo: 'Studio Wide', reaction: 'Reaction' };
    const tw = V ? 112 : 176, x0 = tw + 24, pps = (rw - x0) / 6.2; let i = 0;
    for (const c in window.WAVES) { const w = window.WAVES[c], r = px(el('wrow', '', box), { top: i * rh, width: rw, height: rh }), bh = rh * .72; const cl = px(el('clap', '', r), { width: tw, height: tw * 9 / 16, top: (rh - tw * 9 / 16) / 2 }); video(cl, cam(c), 10, 1.15, atEvent(c, .5)); tl.fromTo(cl, { scale: 1 }, { scale: 1.07, duration: .1, ease: 'power2.out', immediateRender: false }, 10.44).to(cl, { scale: 1, duration: .4, ease: 'power2.inOut' }, 10.56); video(cl, cam(c), 8.4, 1.6, atEvent(c, 1.7) + [0, .2, .1, .3][i]);
      const bars = w.peaks.map((v, k) => `<rect x="${(k * .05 * pps).toFixed(1)}" y="${(bh / 2 - Math.max(1.5, v * bh / 2)).toFixed(1)}" width="${(.05 * pps * .62).toFixed(1)}" height="${Math.max(3, v * bh).toFixed(1)}" rx="1.5" fill="${i ? '#5b7389' : '#38bdf8'}"/>`).join(''); const m = px(el('abs', `<svg width="${rw}" height="${bh}">${bars}</svg>`, r), { left: x0, top: (rh - bh) / 2, width: rw - x0, height: bh, overflow: 'hidden' }); const s = m.querySelector('svg');
      gsap.set(s, { x: 0 }); const rects = s.querySelectorAll('rect'); tl.fromTo(rects, { scaleY: 0, transformOrigin: '50% 50%' }, { scaleY: 1, duration: V ? .2 : .4, ease: OUT, stagger: { amount: V ? .15 : .25 } }, 8.42 + q + i * .06);
      tl.to(s, { x: (w.start - window.WAVES.host.start) * pps, duration: .74, ease: 'power4.inOut' }, 9.26 + (i ? (i - 1) * .04 : 0)); if (i) tl.to(rects, { fill: '#38bdf8', duration: .25 }, 9.92); i++; }
    tl.to(box, { opacity: 1, duration: .25 }, 8.4 + q).to(box, { opacity: 0, y: -24, duration: V ? .25 : .32, ease: 'power2.in' }, 10.75);
    const cx = x0 + (1 - window.WAVES.host.start) * pps, ml = px(el('', '', box, 'mline'), { left: cx - 1.5 + .05 * pps * .3, top: -6, height: rh * 4 + 12 }); tl.fromTo(ml, { scaleY: 0, opacity: 0, transformOrigin: '50% 0%' }, { scaleY: 1, opacity: 1, duration: .28, ease: OUT }, 9.96).to(ml, { scaleX: 3, duration: .08, ease: 'power2.out' }, 10.46).to(ml, { scaleX: 1, duration: .3 }, 10.56); }

  /* ---------- scene 4: live switching */
  go(11.0, .85, HOME); 
  if (!V) { go(12.0, .9, at(.5, 0, .955, .5, .112)); go(12.9, 3.0, at(.5, 0, .985, .5, .112), 'sine.inOut'); };
  show(head(V ? ['Switch', 'cameras live.'] : ['Switch cameras live.'], strip), 12.02, 16.05);
  const keys = [['1', 0], ['2', 1], ['4', 2], ['3', 3]], ks = V ? 100 : 80, kEl = {}; keys.forEach(([k, i]) => { const e = px(el('key', `${k}<b>${k}</b>`), { width: ks, height: ks, fontSize: ks * .44, left: V ? 72 + i * 124 : W - 96 - (4 - i) * 108 + 22, top: V ? 462 : 18 }); kEl[k] = e; tl.fromTo(e, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: .45, ease: OUT }, 12.25 + i * .06).to(e, { opacity: 0, y: V ? 20 : -20, duration: .25 }, 15.95); });
  const press = (k, t, hold) => { const e = kEl[k]; tl.to(e, { y: 7, scale: .955, duration: .05, ease: 'power2.in' }, t - .04).to(e.querySelector('b'), { opacity: 1, duration: .04 }, t - .03).to(e, { y: 0, scale: 1, duration: .28, ease: 'power3.out' }, t + .08).to(e.querySelector('b'), { opacity: 0, duration: .3 }, t + hold); };
  tl.set(kEl['1'].querySelector('b'), { opacity: 1 }, 12.6).to(kEl['1'].querySelector('b'), { opacity: 0, duration: .15 }, 13.95);
  const kp = ev('podcast', 'key'); kp.forEach((e, i) => { const t = e.t + T.podcast; if (t < 15.9) press(e.key, t, Math.max(.12, (kp[i + 1]?.t ?? e.t + .5) - e.t - .25)); });
  /* follow the playhead over the new cuts */
  const ruler = window.TIMELINE.podcast; const ph = (t) => ruler.x0 + (3.6 + (t - 12)) / ruler.dur * ruler.w;
  if (V) { go(15.85, .7, at(ph(16.4), .655, 1.36, .5, .5)); go(16.6, 2.9, at(ph(19.4) - .06, .655, 1.4, .55, .5), 'sine.inOut'); } else { go(15.8, .8, at(.49, .87, 1.46, .5, .80)); go(16.6, 2.95, at(.515, .87, 1.54, .5, .805), 'sine.inOut'); }
  const footS = scr(V ? { left: 0, top: 0, width: 1, height: 1 } : { left: 0, bottom: 0, width: W, height: 236 }, V ? 'none' : 'linear-gradient(#07090c00,#07090cf0 46%,#07090c)');
  tl.to(footS, { opacity: 1, duration: .4 }, 16.0).to(footS, { opacity: 0, duration: .35 }, 19.6);
  show(head(V ? ['Every switch', 'becomes a cut.'] : ['Every switch becomes a cut.'], foot), 16.25, 19.85);

  /* ---------- scene 5: AI Director */
  go(19.75, .75, V ? at(.896, .37, 2.0, .5, .5) : at(.895, .345, 1.72, .815, .5), 'expo.inOut'); tl.to(sideS, { opacity: 1, duration: .34, ease: 'power2.out' }, 19.8); if (V) go(20.55, 4.1, at(.896, .37, 2.05, .5, .5), 'sine.inOut'); else go(20.55, 4.1, at(.895, .345, 1.79, .815, .5), 'sine.inOut'); tl.to(sideS, { opacity: 0, duration: .5, ease: 'power2.inOut' }, 24.72);
  show(head(V ? ['Meet', 'AI Director.'] : ['Meet', 'AI Director.'], { ...side, top: V ? 240 : 250, fontSize: V ? 136 : 156 }), 20.1, 22.0);
  [['Speakers.', 'host', 22], ['Reactions.', 'facecam', 22.75], ['Gameplay.', 'gameplay', 23.5]].forEach(([w, c, t], i) => { const last = i === 2, end = 24.75, sz = V ? 104 : 124, top = V ? 196 + i * 122 : 262 + i * 176; const e = px(el('word', w), { left: V ? 262 : 360, top, fontSize: sz, lineHeight: 1.1 }); const tw = V ? 160 : 200, f = px(el('clap', ''), { left: V ? 72 : 128, top: top + (sz * 1.1 - tw * 9 / 16) / 2, width: tw, height: tw * 9 / 16, opacity: 0 }); video(f, cam(c), t, end - t, atEvent(c, { host: 1.9, facecam: 13.0, gameplay: 11.2 }[c]));
    tl.fromTo(e, { x: -46, opacity: 0 }, { x: 0, opacity: 1, duration: .5, ease: OUT }, t).fromTo(f, { opacity: 0, scale: .8 }, { opacity: 1, scale: 1, duration: .45, ease: OUT }, t - .02); if (!last) tl.to(e, { color: '#7d8896', duration: .35 }, t + .75); tl.to([e, f], { opacity: 0, x: -30, duration: .28, ease: 'power2.in' }, end - .3 + i * .02); });
  const note = px(el('note', `Analysis time compressed. Actual run: ${Math.round(E.director.analysisSeconds)} s.`), V ? { left: 72, top: 1566, fontSize: 28 } : { left: 130, top: 968, fontSize: 25 }); tl.to(note, { opacity: 1, duration: .25 }, 21.6).to(note, { opacity: 0, duration: .25 }, 23.9);
  const ab = region('director', 'apply'), fo = px(el('focus', '', stage), { left: ab.x * 1920 - 5, top: ab.y * 1080 - 5, width: ab.w * 1920 + 10, height: ab.h * 1080 + 10 }); tl.fromTo(fo, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: .35, ease: OUT }, 23.15).to(fo, { opacity: 0, duration: .07, ease: 'none' }, 24.42);
  go(24.7, .8, V ? at(.489, .53, .8, .5, .5) : at(.49, .87, 1.4, .5, .80)); go(25.5, 1.6, V ? at(.489, .53, .82, .5, .5) : at(.50, .87, 1.46, .5, .805), 'sine.inOut');
  tl.to(footS, { opacity: 1, duration: .4 }, 24.9).to(footS, { opacity: 0, duration: .35 }, 26.75); show(head(V ? ['An editable', 'first cut.'] : ['An editable first cut.'], foot), 25.02, 27.0);

  /* ---------- scene 6: scale */
  go(26.75, .8, V ? at(gcx, gcy, 1.86, .5, .5) : at(.497, .31, 1.62, .5, .42)); go(27.55, 2.1, V ? at(gcx, gcy, 1.92, .5, .5) : at(.497, .31, 1.68, .5, .42), 'sine.inOut');
  tl.to(footS, { opacity: 1, duration: .4 }, 27.0).to(footS, { opacity: 0, duration: .35 }, 29.65); show(head(['Up to 16 angles.'], V ? { ...foot, fontSize: 118 } : { ...foot, top: 918, fontSize: 104 }), 27.2, 29.85);
  go(29.6, .75, V ? HOME : at(.5, 0, .965, .5, .112));
  show(head(V ? ['GPU-accelerated', 'previews.'] : ['GPU-accelerated previews.'], { ...strip, ...(V ? { fontSize: 112, top: 220 } : {}) }, V ? 'Optimized as you edit.' : ''), 30.0, 32.15);
  if (!V) { const s = px(el('note', 'Optimized as you edit.'), { right: 96, top: 46, fontSize: 32, color: '#b9c3cf' }); tl.fromTo(s, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .45, ease: OUT }, 30.3).to(s, { opacity: 0, duration: .25 }, 31.85); }

  /* ---------- scene 7: program monitor becomes the finished video */
  const pb = region('sixteen', 'program'), pr = { w: pb.w * 1920, h: pb.w * 1920 * 9 / 16 }, pcx = pb.x + pb.w / 2, pcy = pb.y + pb.h / 2, sB = E.sixteen.seq; const pg = px(el('pgm abs', '', stage), { left: pcx * 1920 - pr.w / 2, top: pcy * 1080 - pr.h / 2, width: pr.w, height: pr.h, overflow: 'hidden', opacity: 0 }); video(pg, cam('gameplay'), 32, 1.02, atEvent('gameplay', sB(32 - T.sixB) + sB.origin)); tl.to(pg, { opacity: 1, duration: .12, ease: 'none' }, 32.1);
  const rs = { w: W, h: H, x: 0, y: 0 }; if (V) tl.set(view, { webkitMaskImage: 'none' }, 32.05).to(view, { top: 0, height: H, duration: .93, ease: 'expo.inOut' }, 32.05); go(32.05, .93, V ? { x: W / 2 - pcx * 1920 * W / pr.w, y: H / 2 - pcy * 1080 * W / pr.w, scale: W / pr.w } : at(pcx, pcy, W / pr.w, .5, .5), 'expo.inOut');
  const res = px(el('', '', root, 'res'), { left: rs.x, top: rs.y, width: rs.w, height: rs.h }); res.className = 'res'; window.EXCERPTS.forEach(([t, d, x]) => { const v = video(res, 'assets/export/after-hours-export.mp4', t, d, x); if (V && t === 36) v.style.objectPosition = '24% 50%'; }); tl.set(res, { opacity: 1 }, 33).set(view, { opacity: 0 }, 33.05);
  tl.fromTo(res, { scale: 1.035 }, { scale: 1, duration: 3.9, ease: 'power1.out' }, 33);
  const rS = scr({ left: 0, bottom: 0, width: W, height: V ? 1100 : 420 }, V ? 'linear-gradient(#05070a00,#05070ac0 50%,#05070ad0)' : 'linear-gradient(#05070a00,#05070ab8)'); tl.to(rS, { opacity: 1, duration: .3 }, 33.1).to(rS, { opacity: 0, duration: .3 }, 36.1); show(head(V ? ['Export from', 'your originals.'] : ['Export from your originals.'], V ? { left: 72, top: 1230, fontSize: 124 } : { left: 128, top: 880, fontSize: 108 }), 33.3, 36.35);

  /* ---------- scene 8: sixteen feeds fold into the mark */
  const cg = px(el('abs', '', root, 'ctile'), { width: rs.w, height: rs.h, left: rs.x, top: rs.y, transformOrigin: '50% 50%', opacity: 0, overflow: 'hidden' }); ORDER.forEach((c, i) => { const d = px(el('tile', '', cg), { width: rs.w / 4 + .6, height: rs.h / 4 + .6, left: (i % 4) * rs.w / 4, top: Math.floor(i / 4) * rs.h / 4 }); const v = video(d, cam(c), 36.4, .72, atEvent(c, 13.6)); if (V && focus[c]) v.style.objectPosition = focus[c] + ' 50%'; });
  const ms = V ? 300 : 236, my = V ? 720 : 356, lc = my, dy = lc - (rs.y + rs.h / 2); gsap.set(cg, { scale: 1 }); tl.set(cg, { opacity: 1 }, 36.5).set(res, { opacity: 0 }, 36.52); tl.fromTo(cg, { scale: 1, y: 0, clipPath: `inset(0px 0px round 0px)` }, { scale: ms / Math.min(W, H), y: dy, clipPath: V ? `inset(${(H - W) / 2}px 0px round ${W * .244}px)` : `inset(0px ${(W - H) / 2}px round ${H * .244}px)`, duration: .5, ease: 'power3.in' }, 36.5).to(cg, { opacity: 0, duration: .05, ease: 'none' }, 37.03);
  const halo = px(el('glow'), { width: 1300, height: 1300, left: W / 2 - 650, top: lc - 650, background: 'radial-gradient(closest-side,#38bdf83a,#38bdf80d 55%,#0000)', opacity: 0 }); tl.fromTo(halo, { opacity: 0, scale: .5 }, { opacity: 1, scale: 1, duration: 1.1, ease: OUT }, 36.98).to(halo, { opacity: .55, duration: 2 }, 38);
  const mk = px(el('', `<img src="assets/branding/logo-titlebar.svg" style="width:100%;height:100%;display:block">`, root, 'mark'), { left: W / 2 - ms / 2, top: lc - ms / 2, width: ms, height: ms }); tl.set(mk, { opacity: 1 }, 37).fromTo(mk, { scale: 1.1 }, { scale: 1, duration: .7, ease: 'expo.out' }, 37);
  const e1 = px(el('end', '<span class="ln" style="display:block;overflow:hidden;padding-bottom:.16em"><span class="in" style="display:inline-block">Clippster Multicam</span></span>'), { top: V ? 980 : 540, fontSize: V ? 112 : 128, fontWeight: 600, letterSpacing: '-.042em', lineHeight: 1.1 }), e2 = px(el('end', 'Every angle. One edit.'), { top: V ? 1128 : 702, fontSize: V ? 58 : 54, fontWeight: 500, letterSpacing: '-.03em', color: '#b9c3cf' }), e3 = px(el('end', 'clippster.app'), { top: V ? 1260 : 842, fontSize: V ? 46 : 38, fontFamily: 'Inter', fontWeight: 500, letterSpacing: '-.015em', color: 'var(--brand)' });
  tl.set(e1, { opacity: 1 }, 37.2).fromTo(e1.querySelector('.in'), { yPercent: 110 }, { yPercent: 0, duration: .7, ease: 'expo.out' }, 37.2).fromTo(e2, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .6, ease: OUT }, 37.75).fromTo(e3, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .6, ease: OUT }, 38.25);
  tl.set({}, {}, D); window.__timelines = window.__timelines || {}; window.__timelines[id] = tl; return tl;
};
