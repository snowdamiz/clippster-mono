/* Clippster · VOD Automation. One film, one timeline, 120 BPM (a beat is 0.5 s).
   UI layers are the real Vue components' DOM (compositions/ui.js), animated piece by piece. */
(() => {
  const D = 39, $ = (q, p = document) => p.querySelector(q), $$ = (q, p = document) => [...p.querySelectorAll(q)], root = $('#root');
  const tl = gsap.timeline({ paused: true }), draws = [];
  const el = (cls, html = '', par = root, id) => { const d = document.createElement('div'); d.className = cls; if (id) d.id = id; d.innerHTML = html; par.append(d); return d; };
  const px = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === 'number' && !['opacity', 'zIndex', 'fontWeight', 'lineHeight'].includes(k) ? o[k] + 'px' : o[k]; return e; };
  const dom = (html) => { const t = document.createElement('div'); t.innerHTML = html; return t.firstElementChild; };
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), E = gsap.parseEase, seg = (t, a, b, e = 'power3.inOut') => E(e)(cl((t - a) / (b - a)));
  const spring = (p) => p >= 1 ? 1 : 1 - Math.exp(-7.2 * p) * (Math.cos(6.4 * p) + .9 * Math.sin(6.4 * p)) * (1 - p * p * p);
  const OUT = 'expo.out', IO = 'power3.inOut';
  const setT = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  /* put local point (u,v) of a 0,0-origin layer at screen (ax,ay), drawn s times its size */
  const at = (u, v, s, ax = 960, ay = 540) => ({ x: ax - u * s, y: ay - v * s, scale: s });
  /* the same for the centre-origin app window */
  const wat = (u, v, s, ax = 960, ay = 540) => ({ x: ax - 960 - (u - 576) * s, y: ay - 540 - (v - 324) * s, scale: s });

  /* ───────── ground */
  const bg = el('abs', '', root, 'bg');
  const lampA = px(el('lamp', '', bg), { width: 1900, height: 1300, left: -500, top: -620, background: 'radial-gradient(closest-side,rgba(32,92,124,.34),rgba(32,92,124,0))' });
  const lampB = px(el('lamp', '', bg), { width: 1700, height: 1200, left: 760, top: 300, background: 'radial-gradient(closest-side,rgba(24,52,78,.42),rgba(24,52,78,0))' });
  const lampC = px(el('lamp', '', bg), { width: 1700, height: 1300, left: 700, top: -300, background: 'radial-gradient(closest-side,rgba(98,76,168,.26),rgba(98,76,168,0))', opacity: 0 });
  tl.fromTo(lampA, { x: 0 }, { x: 420, duration: D, ease: 'none' }, 0).fromTo(lampB, { x: 0 }, { x: -360, duration: D, ease: 'none' }, 0);
  el('abs', '', root, 'grain');

  /* ───────── type */
  const head = (lines, o) => px(el('h', lines.map((l) => `<span class="l">${l.split(' ').map((w) => `<span class="w">${w.replace(/_/g, ' ')}</span>`).join(' ')}</span>`).join('')), o);
  const show = (h, a, b, mode = 'rise', st = .06) => {
    const w = $$('.w', h); gsap.set(h, { opacity: 0 }); tl.set(h, { opacity: 1 }, a);
    if (mode === 'rise') tl.fromTo(w, { y: '.55em', opacity: 0, filter: 'blur(10px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: .55, ease: OUT, stagger: st }, a);
    if (mode === 'blur') tl.fromTo(w, { opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0px)', duration: .32, ease: 'power2.out', stagger: st }, a);
    if (mode === 'side') tl.fromTo(w, { x: -46, opacity: 0, filter: 'blur(8px)' }, { x: 0, opacity: 1, filter: 'blur(0px)', duration: .5, ease: OUT, stagger: st }, a);
    if (b) tl.to(w, { opacity: 0, filter: 'blur(9px)', duration: .22, ease: 'power2.in', stagger: .018 }, b - .26).set(h, { opacity: 0 }, b + .06);
    return h;
  };
  const sub = (html, o, a, b) => { const s = px(el('s', html), o); gsap.set(s, { opacity: 0 }); tl.fromTo(s, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .5, ease: OUT }, a); if (b) tl.to(s, { opacity: 0, duration: .22 }, b - .24); return s; };
  const mid = { left: 0, width: 1920, textAlign: 'center' };

  /* ───────── cursor: one per layer, so it rides with the UI it touches */
  const CUR = '<svg viewBox="0 0 30 36" width="30" height="36"><path d="M4 3v25l6.6-6 4.2 9.6 4.6-2-4.2-9.4 9-.6z" fill="#fff" stroke="#0a0c10" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const cursor = (par) => { const c = el('cur', CUR, par); gsap.set(c, { opacity: 0 }); return c; };
  const go = (c, t, d, x, y, k) => tl.to(c, { x: x - 4, duration: d, ease: 'power3.inOut' }, t).to(c, { y: y - 3, duration: d, ease: 'power2.inOut' }, t).to(c, { scale: k, duration: d }, t);
  const press = (c, t, k) => tl.to(c, { scale: k * .82, duration: .07, ease: 'power2.in' }, t - .07).to(c, { scale: k, duration: .26, ease: 'power2.out' }, t);

  /* ───────── 1 · hook: a recording that will not end (0–4) */
  const N = 64, TW = 150, TH = 178, SW = N * TW, hook = el('abs o0', '', root, 'hook');
  const hl = px(el('lane', '', hook), { left: 0, top: 58, width: SW, height: TH, borderRadius: 14 });
  const thumbs = [...Array(N)].map((_, i) => { const m = document.createElement('img'); m.src = `assets/media/t${String(i).padStart(2, '0')}.jpg`; px(m, { left: i * TW, width: TW - 3, height: TH }); hl.append(m); return m; });
  for (let h = 0; h <= 16; h++) px(el('tick', `${h >> 1}:${h % 2 ? '30' : '00'}:00<i></i>`, hook), { left: h * SW / 16 + 2, top: 4 });
  const ph = px(el('abs', '', hook), { top: 44, width: 5, height: TH + 28, borderRadius: 3, background: '#38bdf8', marginLeft: -2 });
  const cnt = px(el('h num', ''), { ...mid, top: 846, fontSize: 118, fontWeight: 500, letterSpacing: '-.03em' });
  const flash = px(el('abs'), { left: 460, top: 676, width: 1000, height: 3, borderRadius: 2, background: '#7dd3fc', opacity: 0 });
  const hms = (s) => [s / 3600, s / 60 % 60, s % 60].map((v) => String(Math.floor(v + 1e-6)).padStart(2, '0')).join(':');
  draws.push((t) => {
    hook.style.visibility = t < 4.1 ? 'visible' : 'hidden'; cnt.style.visibility = hook.style.visibility; if (t > 4.1) return;
    const p = .012 + .988 * Math.pow(cl(t / 2), 2.3), hx = p * SW, s = 1.42 - .5 * seg(t, 0, 2.4, 'power2.inOut'), sx = 1240 + 520 * cl(t / 2) + 760 * seg(t, 1.7, 3.6, 'power2.inOut');
    const k = seg(t, 3.42, 3.92, 'power4.in');
    gsap.set(hook, { x: sx - hx * s, y: 677 - (58 + TH / 2) * s * (1 - k * .985), scaleX: s, scaleY: s * (1 - k * .985), opacity: 1 - seg(t, 3.84, 3.96, 'none') });
    thumbs.forEach((m, i) => { const a = i ? 2 * Math.pow((i + .15) / N, 1 / 2.3) : -1, q = E('power3.out')(cl((t - a) / .22)); m.style.opacity = q; m.style.transform = `translateY(${(1 - q) * 34}px)`; });
    ph.style.left = hx + 'px';
    setT(cnt, hms((p - .012) / .988 * 28800)); cnt.style.color = t < 2 ? '#959dab' : '#eef0f4'; cnt.style.opacity = 1 - seg(t, 3.3, 3.6, 'none');
  });
  show(head(['Another 8-hour stream?'], { ...mid, top: 300, fontSize: 156 }), 1.25, 2.72, 'rise', .07);
  show(head([`Let’s automate_that.`], { ...mid, top: 300, fontSize: 156 }), 2.75, 3.88, 'blur', .09);
  tl.fromTo(flash, { opacity: 0, scaleX: 1.9 }, { opacity: 1, scaleX: 1, duration: .16, ease: 'power2.out' }, 3.84).to(flash, { opacity: 0, duration: .3 }, 4.06);

  /* ───────── 2 · the real Creator profiles page (4–7.5) */
  const win = el('abs', UI.creators, root, 'win'), cards = $$('article', win), cardOff = cards[0];
  const cardOn = dom(UI.card); cardOff.after(cardOn); cardOn.style.display = 'none';
  gsap.set(win, { opacity: 0, transformOrigin: '50% 50%' });
  const wake = { ...wat(576, 324, 1.48, 960, 846), rotationX: 30 };
  tl.set(win, { opacity: 1, ...wake }, 3.95).fromTo(win, { clipPath: 'inset(49.8% 0% 49.8% 0% round 12px)' }, { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: .7, ease: OUT }, 3.95)
    .fromTo(win, { y: wat(576, 324, 1.48, 960, 677).y }, { y: wake.y, duration: .8, ease: OUT }, 3.95);
  tl.fromTo(cards, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: OUT, stagger: .06 }, 4.12);
  show(head(['Introducing'], { ...mid, top: 64, fontSize: 54, color: '#38bdf8', letterSpacing: '-.02em' }), 4.25, 5.85, 'blur');
  show(head(['VOD Automation'], { ...mid, top: 128, fontSize: 168 }), 4.4, 5.85, 'rise', .1);
  tl.to(win, { ...wat(394, 316, 2.95), rotationX: 0, duration: .95, ease: IO }, 5.6);
  const rest = [...cards.slice(1), $('aside', win), $('.page-header', win), $('.page-toolbar', win), $('.titlebar', win)];
  tl.to(rest, { opacity: .25, filter: 'blur(2.5px)', duration: .6, ease: 'power2.inOut' }, 5.8);
  const curA = cursor(win); tl.set(curA, { x: 640, y: 470, scale: .62 }, 5.9).to(curA, { opacity: 1, duration: .15 }, 6.05); go(curA, 6.02, .66, 494, 320, .62); press(curA, 6.75, .62);
  const setBtn = $$('span', cardOff).find((b) => b.textContent.trim() === 'Set up' && b.className.includes('inline-flex'));
  tl.to(setBtn, { backgroundColor: '#7dd3fc', duration: .12 }, 6.55).to(setBtn, { scale: .94, duration: .07 }, 6.69).to(setBtn, { scale: 1, duration: .25 }, 6.76).to(curA, { opacity: 0, duration: .15 }, 6.9);

  /* ───────── the real dialog, assembled from its captured states so each piece can move */
  const ovl = el('abs', '', root, 'ovl'); gsap.set(ovl, { opacity: 0 });
  const dlg = el('abs o0', '', root, 'dlg'), D4 = dom(UI.d4), D2 = dom(UI.d2), D0 = dom(UI.d0); dlg.append(D4); gsap.set(dlg, { opacity: 0 });
  const bodyOf = (d) => $('.flex.flex-col.gap-4', d), B = bodyOf(D4), [fCh, rows, fPr, fRg, fCr, alertEl] = [...B.children];
  const wrap = el('', '', B), inner = el('flex flex-col gap-4', '', wrap); wrap.style.marginTop = '-16px'; inner.style.paddingTop = '16px'; B.insertBefore(wrap, alertEl); inner.append(fPr, fRg, fCr); wrap.style.overflow = 'hidden';
  const trig = (f) => $('[data-state]', f);
  const chK = trig(fCh), chT = trig(bodyOf(D0).children[0]); chK.after(chT); chK.style.display = 'none';
  const swap = (a, b, t) => tl.set(a, { display: 'none' }, t).set(b, { display: 'flex' }, t);
  /* switches */
  const sw = $$('.h-\\[18px\\].w-8', D4).map((s) => { const th = s.firstElementChild; th.style.translate = 'none'; gsap.set(s, { backgroundColor: '#2c313b' }); gsap.set(th, { x: 1 }); return [s, th]; });
  const flip = ([s, th], t, on = true) => tl.to(th, { x: on ? 15 : 1, duration: .42, ease: spring }, t).to(s, { backgroundColor: on ? '#38bdf8' : '#2c313b', duration: .16 }, t);
  gsap.set(sw[2][0], { backgroundColor: '#38bdf8' }); gsap.set(sw[2][1], { x: 15 });
  /* scan range: "First 60 minutes" row, then "Entire VOD" with auto-stop */
  const rA = bodyOf(D2).children[3], A1 = rA.children[1], A2 = rA.children[2], [, B1, B2, B3] = [...fRg.children];
  const bs = el('', '', fRg); bs.append(B2, B3); B3.style.marginTop = '6px'; bs.style.overflow = 'hidden'; fRg.insertBefore(A1, B1); fRg.insertBefore(A2, B1); B1.style.display = 'none'; bs.style.display = 'none';
  const crV = fCr.lastElementChild.lastElementChild, detP = $$('p,span', rows).filter((s) => s.children.length === 0 && s.className.includes('text-xs'))[1];
  const prV = $$('span', trig(fPr)).find((s) => s.children.length === 0 && s.textContent.trim()) || trig(fPr).firstElementChild;
  const menu = (html, x, y, w) => { const m = px(el('menu', html, dlg), { left: x, top: y, width: w, zIndex: 30 }); gsap.set(m, { opacity: 0 }); const it = $$('.cursor-default', m).filter((i) => i.className.includes('py-1.5')); return { m, it }; };
  const openM = (o, t, first = 0) => { tl.set(o.it, { backgroundColor: 'rgba(255,255,255,0)' }, t).set(o.it[first], { backgroundColor: 'rgba(255,255,255,.075)' }, t).fromTo(o.m, { opacity: 0, scale: .95, y: -8 }, { opacity: 1, scale: 1, y: 0, duration: .24, ease: OUT }, t); };
  const pick = (o, i, t, from = 0) => { for (let k = from; k <= i; k++) tl.set(o.it, { backgroundColor: 'rgba(255,255,255,0)' }, t - .3 + .2 * (k - from) / Math.max(1, i - from)).set(o.it[k], { backgroundColor: 'rgba(255,255,255,.075)' }, t - .3 + .2 * (k - from) / Math.max(1, i - from)); tl.to(o.m, { opacity: 0, scale: .97, duration: .1, ease: 'power2.in' }, t + .02); };
  const mCh = menu(UI.mch, 20, 138.3, 172), mPr = menu(UI.mpr, 20, 349.2, 266), mRg = menu(UI.mrg, 20, 421.2, 128);
  gsap.set(wrap, { height: 0 });
  const curD = cursor(dlg);

  /* opens on the click */
  tl.to(win, { ...wat(394, 316, 1.9), filter: 'blur(7px)', duration: .6, ease: 'power3.out' }, 6.8).to(ovl, { opacity: 1, duration: .3 }, 6.8);
  tl.set(dlg, at(240, 225, 1.5), 6.8).to(dlg, { opacity: 1, duration: .16, ease: 'none' }, 6.82).to(dlg, { ...at(240, 225, 1.72), duration: .62, ease: OUT }, 6.82);

  /* ───────── 3 · automatic downloads (7.5–12) */
  tl.to(dlg, { ...at(240, 225, 1.72, 1386, 540), duration: .75, ease: IO }, 7.4).to(win, { opacity: .4, duration: .6 }, 7.4);
  show(head(['Never miss', 'a VOD.'], { left: 128, top: 150, fontSize: 158 }), 7.75, 12.0, 'side', .07);
  sub('Automatic downloads.<br>No detection credits required.', { left: 134, top: 508, fontSize: 40 }, 8.25, 12.0);
  tl.set(curD, { x: 330, y: 330, scale: .85 }, 7.6).to(curD, { opacity: 1, duration: .2 }, 7.9); go(curD, 7.75, .5, 300, 121, .85); press(curD, 8.25, .85); openM(mCh, 8.27); go(curD, 8.5, .42, 118, 193, .85); pick(mCh, 1, 9.0); press(curD, 9.0, .85); swap(chT, chK, 9.03);
  go(curD, 9.12, .55, 445, 184, .85); press(curD, 9.75, .85); flip(sw[0], 9.76);
  const dl = px(el('abs o0', UI.download, root, 'dl'), { width: 290 }), dBar = $('.h-full.bg-brand', dl), dSp = $$('.animate-spin', dl), dPct = $$('.tabular', dl).find((e) => /%/.test(e.textContent)), dTm = $$('.tabular', dl).find((e) => /\//.test(e.textContent));
  gsap.set(dl, { opacity: 0 }); tl.fromTo(dl, { ...at(145, 111, 1.3, 372, 900), opacity: 0 }, { ...at(145, 111, 1.62, 369, 838), opacity: 1, duration: .6, ease: OUT }, 9.9).to(dl, { opacity: 0, y: '-=24', duration: .24, ease: 'power2.in' }, 11.76);
  gsap.set(dl, { zIndex: 40, boxShadow: '0 40px 80px -20px rgba(0,0,0,.7)', borderRadius: 12 });
  draws.push((t) => { if (t < 9.8 || t > 12.1) return; const p = seg(t, 10.1, 11.5, 'power1.inOut'), s = p * 28800, f = (v) => { v = Math.round(v); return `${v / 3600 | 0}:${String((v / 60 | 0) % 60).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; }; dBar.style.width = p * 100 + '%'; setT(dPct, Math.round(p * 100) + '%'); setT(dTm, `${f(s)} / 8:00:00`); dSp.forEach((e) => (e.style.rotate = t * 360 + 'deg')); });

  /* ───────── 4 · AI clip detection (12–17) */
  tl.to(lampC, { opacity: 1, duration: 1 }, 11.9).to(lampC, { opacity: 0, duration: .8 }, 16.8);
  tl.to(dlg, { ...at(240, 225, 1.42, 560, 540), duration: .8, ease: IO }, 11.75);
  show(head(['Automatically', 'find the', 'best moments.'].map((s) => s), { left: 1052, top: 136, fontSize: 120 }), 12.2, 17.0, 'side', .07);
  go(curD, 12.05, .55, 445, 245, 1.05); press(curD, 12.75, 1.05); flip(sw[1], 12.76);
  tl.to(wrap, { height: 255, duration: .7, ease: OUT }, 12.8).fromTo(inner.children, { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: .45, ease: OUT, stagger: .08 }, 12.86).to(dlg, { y: 540 - 352.5 * 1.42, duration: .7, ease: OUT }, 12.8);
  go(curD, 13.1, .5, 330, 332, 1.05); press(curD, 13.75, 1.05); openM(mPr, 13.77); go(curD, 13.95, .42, 190, 404, 1.05); pick(mPr, 1, 14.5); press(curD, 14.5, 1.05); go(curD, 14.75, .5, 470, 560, 1.05); tl.to(curD, { opacity: 0, duration: .2 }, 15.1);
  /* the same credit panel, brought forward */
  const big = px(el('abs o0', '', root), { width: 440, zIndex: 40 }), bigP = fCr.cloneNode(true); big.append(bigP); const bigV = bigP.lastElementChild.lastElementChild; gsap.set(big, { opacity: 0 });
  sub('Starts with the <span style="color:#eef0f4">first 60 minutes.</span>', { left: 1056, top: 618, fontSize: 42 }, 14.9, 17.0);
  tl.fromTo(big, { x: 1056, y: 730, scale: 1.72, opacity: 0 }, { x: 1056, y: 706, scale: 1.72, opacity: 1, duration: .5, ease: OUT }, 15.1).to(big, { opacity: 0, duration: .22 }, 16.76);
  const rgRing = px(el('ring', '', dlg), { left: 14, top: 383, width: 280, height: 37 }); tl.fromTo(rgRing, { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: .3, ease: OUT }, 14.95).to(rgRing, { opacity: 0, duration: .3 }, 16.5);

  /* ───────── 5 · control your credits (17–25) */
  tl.to(dlg, { ...at(240, 452, 2.2), duration: .75, ease: IO }, 16.7);
  tl.set(curD, { x: 250, y: 560, scale: .66 }, 16.9).to(curD, { opacity: 1, duration: .15 }, 17.05); go(curD, 16.98, .5, 96, 404, .66); press(curD, 17.5, .66); openM(mRg, 17.52); go(curD, 17.68, .46, 92, 510, .66); pick(mRg, 2, 18.25); press(curD, 18.25, .66);
  tl.set([A1, A2], { display: 'none' }, 18.29).set(B1, { display: 'flex' }, 18.29).set(bs, { display: 'block' }, 18.29).fromTo(trig(B1.parentNode) && $('[data-state]', B1), { width: 120 }, { width: 440, duration: .5, ease: OUT, immediateRender: false }, 18.29).fromTo(bs, { height: 18, opacity: 0 }, { height: 100, opacity: 1, duration: .55, ease: OUT, immediateRender: false }, 18.36).set(wrap, { height: 'auto' }, 18.29);
  tl.to(curD, { opacity: 0, duration: .15 }, 18.5);
  const asRing = px(el('ring', '', dlg), { left: 9, top: 428, width: 462, height: 40 }); tl.fromTo(asRing, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: .35, ease: OUT }, 18.62).to(asRing, { opacity: 0, duration: .2 }, 19.55);
  tl.to(dlg, { ...at(240, 452, 1.8), opacity: 0, filter: 'blur(10px)', duration: .35, ease: 'power2.in' }, 19.6).set(dlg, { filter: 'none' }, 19.98).to(ovl, { opacity: 0, duration: .3 }, 19.6).set(win, { opacity: 0 }, 19.8);

  const SX = 120, W8 = 1680, sc = el('abs', '', root, 'sc'); px(sc, { width: 1920, height: 1080 }); gsap.set(sc, { opacity: 0 });
  tl.fromTo(sc, { opacity: 0, scale: 1.07 }, { opacity: 1, scale: 1, duration: .55, ease: OUT }, 19.85).to(sc, { opacity: 0, scale: .97, duration: .24, ease: 'power2.in' }, 24.9);
  const film = (par, y, h, n = 24) => { const L = px(el('lane', '', par), { left: SX, top: y, width: W8, height: h }); for (let i = 0; i < n; i++) { const m = document.createElement('img'); m.src = `assets/media/t${String(Math.round(i * 63 / (n - 1))).padStart(2, '0')}.jpg`; px(m, { left: i * W8 / n, width: W8 / n - 2, height: h }); L.append(m); } return L; };
  const ruler = (par, y) => { for (let h = 0; h <= 8; h++) { const e = px(el('tick', `${h}:00:00`, par), { top: y, left: SX + h * W8 / 8 }); e.style.transform = `translateX(${h === 0 ? 0 : h === 8 ? -100 : -50}%)`; } };
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; let ev = .4; const PK = [...Array(280)].map((_, i) => { if (i % 6 === 0) ev = .22 + rnd() * .55; return cl(ev * (.5 + rnd() * .7), .06, 1); });
  const wave = (fill, h) => `<svg width="${W8}" height="${h}" style="display:block">${PK.map((v, i) => `<rect x="${i * 6 + 1}" y="${(h * (1 - v)) / 2}" width="4" height="${h * v}" rx="2" fill="${fill}"/>`).join('')}</svg>`;
  px(el('pt', 'Full VOD downloads', sc), { left: SX, top: 372, color: '#eef0f4' }); px(el('pt num', '8:00:00', sc), { right: 120, top: 372, color: '#959dab' });
  const F5 = film(sc, 420, 150); ruler(sc, 584);
  const wl = px(el('lane', '', sc), { left: SX, top: 632, width: W8, height: 104, background: '#0e1015' }), wOff = px(el('abs', wave('#2c313b', 104), wl), {}), wOn = px(el('abs', wave('#38bdf8', 104), wl), { overflow: 'hidden', height: 104 }), wash = px(el('abs', '', wl), { height: 104, background: 'linear-gradient(90deg,rgba(56,189,248,.10),rgba(56,189,248,.20))' });
  const scanH = px(el('abs', '', sc), { top: 620, width: 4, height: 128, borderRadius: 2, background: '#7dd3fc', boxShadow: '0 0 22px rgba(56,189,248,.65)' });
  const lim = px(el('abs', '', sc), { top: 404, width: 4, height: 346, marginLeft: -2, borderRadius: 2, background: 'linear-gradient(#eef0f4 0 170px,transparent 170px 222px,#eef0f4 222px)' }), limT = px(el('pt', '', sc), { top: 362, padding: '3px 16px', borderRadius: 10, background: '#eef0f4', color: '#0b0d11', fontWeight: 600, fontSize: 29, transform: 'translateX(-50%)' });
  const capL = px(el('pt num', '', sc), { left: SX, top: 754, color: '#38bdf8' }), capR = px(el('pt', 'Not scanned. No credits used.', sc), { top: 754, color: '#697181' });
  const cr = px(el('h num', '', sc), { right: 120, top: 78, fontSize: 212, textAlign: 'right', fontWeight: 600, letterSpacing: '-.05em', lineHeight: 1 }), crS = px(el('s', 'credits for this 8-hour VOD', sc), { right: 124, top: 284, fontSize: 32 });
  px(el('s', 'Example: standard detection at 1 credit / minute.', sc), { ...mid, top: 1008, fontSize: 30, color: '#697181' });
  const h5a = show(head(['Long streams.'], { left: 116, top: 88, fontSize: 116, color: '#959dab' }), 19.95, 22.1, 'side'); show(head(['Controlled spending.'], { left: 116, top: 212, fontSize: 116 }), 20.4, 22.1, 'side');
  show(head(['Set your own', 'detection limits.'], { left: 116, top: 88, fontSize: 116 }), 22.15, 25.0, 'side', .05);
  /* the real auto-stop row, live */
  const ctl = px(el('abs o0', '', sc), { width: 484, padding: '14px 22px', borderRadius: 16, background: '#191c23', boxShadow: '0 0 0 1px rgba(255,255,255,.085),0 30px 70px -20px rgba(0,0,0,.8)', boxSizing: 'border-box' }), rowC = B2.cloneNode(true); rowC.style.marginTop = 0; ctl.append(rowC);
  const cLab = $('.font-medium', rowC), cInp = $('input', rowC), cSwE = $('.w-8', rowC), cTh = cSwE.firstElementChild, cHr = [...rowC.childNodes].find((n) => n.nodeType === 3 && /hour/.test(n.nodeValue)); const hrS = document.createElement('span'); hrS.textContent = 'hours'; cHr.replaceWith(hrS); cInp.style.width = '64px'; gsap.set(cSwE, { backgroundColor: '#38bdf8' }); gsap.set(cTh, { x: 15 });
  gsap.set(ctl, { opacity: 0 }); tl.fromTo(ctl, { ...at(242, 30, 1.95, 960, 930), opacity: 0 }, { ...at(242, 30, 1.95, 960, 896), opacity: 1, duration: .5, ease: OUT }, 22.05);
  const curC = cursor(ctl); tl.set(curC, { x: 330, y: 80, scale: .72 }, 22.1).to(curC, { opacity: 1, duration: .15 }, 22.3); go(curC, 22.2, .4, 180, 33, .72); press(curC, 22.62, .72); go(curC, 22.95, .42, 448, 32, .72); press(curC, 23.45, .72); press(curC, 24.2, .72);
  flip([cSwE, cTh], 23.46, false); flip([cSwE, cTh], 24.21, true);
  const LIM = (t) => { let L = 8; L += (4 - L) * seg(t, 20.35, 20.95, 'power3.inOut'); L += (6 - L) * seg(t, 22.7, 23.05); L += (8 - L) * seg(t, 23.46, 23.9); return L + (4 - L) * seg(t, 24.21, 24.65); };
  draws.push((t) => {
    if (t < 19.8 || t > 25.3) return; const L = LIM(t), scan = t < 21.6 ? 4 * seg(t, 20.7, 21.6, 'power1.inOut') : L, x = L / 8 * W8, sx = scan / 8 * W8, off = t >= 23.46 && t < 24.21;
    wOn.style.width = sx + 'px'; wash.style.width = sx + 'px'; scanH.style.left = SX + sx - 2 + 'px'; scanH.style.opacity = t < 20.7 ? 0 : 1;
    const m = seg(t, 20.35, 20.5, 'none') * (1 - seg(t, 23.46, 23.56, 'none') + seg(t, 24.3, 24.42, 'none')); lim.style.left = SX + x + 'px'; lim.style.opacity = m; limT.style.left = Math.min(SX + x, SX + W8 - limT.offsetWidth / 2) + 'px'; limT.style.opacity = m; setT(limT, `Auto-stop · ${Math.round(L)} h`);
    [...F5.children].forEach((im, i) => { const d = cl(((i + .5) / 24 * 8 - L) * 3 + .5) * (t > 20.35 ? 1 : 0); im.style.opacity = 1 - .5 * d; im.style.filter = d ? `saturate(${1 - .75 * d})` : ''; });
    setT(cr, String(Math.round(L * 60))); cr.style.color = t > 20.9 && !off && L < 7.5 ? '#38bdf8' : L > 7.5 && t > 23 ? '#fbbf24' : '#eef0f4';
    setT(capL, scan > .02 ? `AI scans ${(L => `${L | 0}:${String(Math.round(L % 1 * 60) % 60).padStart(2, '0')}:00`)(scan)}` : 'AI detection'); capR.style.left = Math.min(SX + x + 22, SX + W8 - capR.offsetWidth) + 'px'; capR.style.opacity = (t > 21.3 ? cl((t - 21.3) * 4) : 0) * (1 - seg(L, 6.2, 6.8, 'none'));
    setT(cLab, off ? 'Auto-stop detection' : 'Auto-stop detection after'); cInp.style.display = hrS.style.display = off ? 'none' : ''; const v = t >= 22.7 && t < 23.46 ? '6' : '4'; if (cInp.value !== v) cInp.value = v; cInp.style.borderColor = t > 22.6 && t < 23.2 ? 'rgba(56,189,248,.34)' : ''; cInp.style.boxShadow = t > 22.6 && t < 23.2 ? '0 0 0 3px rgba(56,189,248,.12)' : '';
  });

  /* ───────── 6 · set it and forget it (25–31) */
  tl.set(win, { ...wat(394, 316, 1.9), filter: 'blur(7px)', opacity: 1 }, 24.95).to(ovl, { opacity: 1, duration: .3 }, 24.95).set(cardOff, { display: 'none' }, 25.2).set(cardOn, { display: 'flex' }, 25.2).set(rest, { opacity: 1, filter: 'none' }, 25.2);
  tl.fromTo(dlg, { ...at(240, 640, 1.7, 960, 640), opacity: 0 }, { ...at(240, 622, 1.95), opacity: 1, duration: .6, ease: OUT, immediateRender: false }, 24.98);
  const dim = [$('header', D4), fCh, rows, fPr, fRg, fCr]; tl.to(dim, { opacity: .28, duration: .35 }, 25.35).to(dim, { opacity: 1, duration: .3 }, 26.2);
  const alRing = px(el('ring', '', dlg), { left: 16, top: 623, width: 448, height: 92, borderRadius: 16 }); tl.fromTo(alRing, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: .35, ease: OUT }, 25.35).to(alRing, { opacity: 0, duration: .2 }, 26.2);
  tl.set(curD, { x: 250, y: 690, scale: .74 }, 25.9).to(curD, { opacity: 1, duration: .15 }, 25.95); go(curD, 25.92, .5, 392, 763, .74); press(curD, 26.5, .74); const en = $$('span', $('footer', D4)).find((s) => /Enable/.test(s.textContent)); tl.to(en, { scale: .95, duration: .07 }, 26.43).to(en, { scale: 1, duration: .2 }, 26.5).to(curD, { opacity: 0, duration: .12 }, 26.6);
  tl.to(dlg, { ...at(240, 622, 1.86), opacity: 0, duration: .2, ease: 'power2.in' }, 26.58).to(ovl, { opacity: 0, duration: .3 }, 26.6).to(win, { ...wat(394, 312, 2.95), filter: 'blur(0px)', duration: .75, ease: OUT }, 26.58).to(rest, { opacity: .25, filter: 'blur(2.5px)', duration: .4 }, 26.6);
  const cOnA = [...cardOn.children].find((c) => /Monitoring/.test(c.textContent)); tl.fromTo(cOnA, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .4, ease: OUT, immediateRender: false }, 26.75);
  const cr6 = px(el('ring', '', cardOn), { left: 6, top: 103, width: 270, height: 66, borderRadius: 10, boxShadow: '0 0 0 1px #38bdf8,0 0 0 4px rgba(56,189,248,.16)' }); cardOn.style.position = 'relative'; tl.fromTo(cr6, { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: .3, ease: OUT }, 26.95).to(cr6, { opacity: 0, duration: .2 }, 27.85);
  tl.to(rest, { opacity: 1, filter: 'blur(0px)', duration: .4 }, 27.9).to(win, { ...wat(576, 324, 1.46), duration: .5, ease: IO }, 27.85).to(win, { x: 0, y: 420, scale: .05, duration: .5, ease: 'power3.in' }, 28.28).to(win, { opacity: 0, duration: .1, ease: 'none' }, 28.7);
  const pipe = px(el('abs', '', root), { width: 1920, height: 1080 }), IC = { v: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>', d: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>', s: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>', c: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>' };
  show(head(['Runs in the background.'], { ...mid, top: 132, fontSize: 142 }), 28.68, 31.1, 'rise', .06); sub('While Clippster is running.', { ...mid, top: 308, fontSize: 44 }, 28.95, 31.1);
  const NX = [300, 740, 1180, 1620], NY = 600, NT = [28.75, 29.25, 29.75, 30.25], NC = ['#38bdf8', '#38bdf8', '#a78bfa', '#34d399'];
  const base = px(el('abs', '', pipe), { left: NX[0], top: NY - 1.5, width: NX[3] - NX[0], height: 3, background: '#22262e' }), fill = px(el('abs', '', pipe), { left: NX[0], top: NY - 1.5, width: NX[3] - NX[0], height: 3, background: 'linear-gradient(90deg,#38bdf8,#38bdf8 45%,#a78bfa 67%,#34d399)', transformOrigin: '0 50%' });
  gsap.set(pipe, { opacity: 0 }); tl.to(pipe, { opacity: 1, duration: .14 }, 28.66); draws.push((t) => { let p = 0; for (let i = 1; i < 4; i++) p += seg(t, NT[i] - .32, NT[i], 'power2.inOut') / 3; fill.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`; });
  const nodes = [['v', 'New VOD available'], ['d', 'Downloading'], ['s', 'AI detection'], ['c', 'Clips ready']].map(([k, l], i) => { const n = px(el('node', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`, pipe), { left: NX[i] - 66, top: NY - 66 }), lb = px(el('nl', l, pipe), { left: NX[i] - 210, top: NY + 92 }); tl.fromTo(n, { scale: .9 }, { scale: 1, color: NC[i], borderColor: NC[i] + '66', backgroundColor: ['#10242f', '#10242f', '#1d1a30', '#10251f'][i], duration: .5, ease: spring }, NT[i]).to(lb, { color: '#eef0f4', duration: .25 }, NT[i]); return [n, lb]; });
  const dock = px(el('abs', '<img src="assets/brand/logo-titlebar.svg" style="width:84px;height:84px;display:block">', pipe), { left: 918, top: 880 }), dkT = px(el('s', '<span style="display:inline-block;width:12px;height:12px;border-radius:6px;background:#34d399;margin-right:12px;vertical-align:4px"></span>Minimized, still running', pipe), { ...mid, top: 980, fontSize: 30 });
  tl.fromTo(dock, { scale: .3, opacity: 0 }, { scale: 1, opacity: 1, duration: .5, ease: spring }, 28.6).fromTo(dkT, { opacity: 0 }, { opacity: 1, duration: .3 }, 28.85);

  /* ───────── 7 · the payoff (31–35) */
  tl.to([dock, dkT, ...nodes.flat()], { opacity: 0, duration: .2, ease: 'power2.in' }, 30.88).to(fill, { opacity: 0, duration: .15 }, 31).fromTo(base, { scaleX: 1 }, { scaleX: W8 / (NX[3] - NX[0]), backgroundColor: '#7dd3fc', duration: .3, ease: 'power3.inOut' }, 30.85).to(pipe, { opacity: 0, duration: .15 }, 31.2);
  const s7 = px(el('abs', '', root), { width: 1920, height: 1080, transformOrigin: '50% 600px' }), F7 = film(s7, 505, 190); ruler(s7, 712); gsap.set(s7, { opacity: 0 });
  tl.set(s7, { opacity: 1 }, 31.1).fromTo(s7, { scaleY: .012 }, { scaleY: 1, duration: .5, ease: OUT }, 31.1);
  const MO = [[.0525, 3], [.1525, 1], [.268, 2], [.3635, 4], [.4405, 0]]; // position in the VOD, clip rank; all within the first four hours
  tl.to(F7.children, { opacity: .3, filter: 'saturate(.35)', duration: .35 }, 31.45);
  const proj = px(el('abs o0', UI.project, root, 'proj'), {}), P1 = { s: 1.19, x: 234, y: 206 }; $$('[data-sl]', proj).forEach((e) => (e.scrollLeft = +e.dataset.sl)); gsap.set(proj, { opacity: 0 });
  const vid = $('#play'); $('.vslot', proj).append(vid);
  const LEN = ['0:38', '0:29', '0:34', '0:41', '0:46'], pth = [...Array(5)].map((_, r) => $(`img[src$="clip${r}.jpg"]`, proj).closest('.relative'));
  show(head(['Less searching.'], { ...mid, top: 62, fontSize: 132 }), 31.3, 33.12, 'rise', .1);
  show(head(['More clipping.'], { ...mid, top: 32, fontSize: 128 }), 33.3, 35.0, 'rise', .1);
  tl.fromTo(proj, { x: P1.x, y: 1120, scale: P1.s, opacity: 1, rotationX: 0 }, { y: P1.y, duration: .8, ease: OUT, immediateRender: false }, 32.95);
  tl.to(s7, { y: 330, opacity: 0, duration: .5, ease: 'power2.in' }, 32.2);
  gsap.set(pth, { opacity: 0 });
  MO.forEach(([f, r], i) => {
    const x = SX + f * W8, t0 = 31.5 + i * .125, e = px(el('fly', `<img src="assets/media/clip${r}.jpg"><b>${LEN[r]}</b>`), { left: 0, top: 0, zIndex: 50 - i }), b = $('b', e); gsap.set(e, { opacity: 0 }); gsap.set(b, { opacity: 0 });
    tl.set(e, { opacity: 1 }, t0).fromTo(e, { x: x - 35, y: 505, width: 70, height: 190, borderRadius: 6 }, { x: x - 42, y: 488, width: 84, height: 224, borderRadius: 12, duration: .4, ease: spring, immediateRender: false }, t0);
    tl.fromTo(e, { boxShadow: '0 0 0 3px #38bdf8,0 0 0 9px rgba(56,189,248,.2)' }, { boxShadow: '0 0 0 1.5px rgba(255,255,255,.16),0 30px 70px -14px rgba(0,0,0,.75)', duration: .6, immediateRender: false }, t0 + .45);
    tl.to(e, { x: 220 + i * 304, y: 292, width: 264, height: 470, borderRadius: 26, duration: .62, ease: 'power3.inOut' }, 32.12 + i * .035).to(b, { opacity: 1, duration: .2 }, 32.6);
    const row = { x: P1.x + 701.5 * P1.s, y: P1.y + (181.5 + r * 100) * P1.s, width: 96 * P1.s, height: 54 * P1.s, borderRadius: 7 };
    tl.to(e, { ...row, duration: .62, ease: 'power3.inOut' }, 33.12 + r * .06).to(b, { opacity: 0, duration: .12 }, 33.2);
    if (r === 4) tl.to(e, { opacity: 0, duration: .16 }, 33.12 + r * .06 + .4); else tl.set(e, { opacity: 0 }, 33.76 + r * .06);
    tl.set(pth[r], { opacity: 1 }, 33.74 + r * .06);
  });
  const rowEls = pth.map((p) => p.parentElement); tl.fromTo(rowEls.map((r) => r.lastElementChild), { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: .45, ease: OUT, stagger: .06, immediateRender: false }, 33.5).to(rowEls[0], { backgroundColor: 'rgba(255,255,255,.045)', duration: .15 }, 34.3);
  /* the recording is playing, so the real transport shows its playing state */
  const pBar = $('.font-mono', proj), pNow = pBar.firstElementChild, pIc = pBar.parentElement.children[1]; pIc.innerHTML = '<svg viewBox="0 0 24 24" class="fill-current" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></svg>';
  draws.push((t) => { if (t > 32.8 && t < 35.6) setT(pNow, Math.max(0, t - 33).toFixed(2)); });
  const curP = cursor(proj); tl.set(curP, { x: 1000, y: 520, scale: 1.1 }, 33.9).to(curP, { opacity: 1, duration: .15 }, 33.95); go(curP, 33.95, .45, 900, 212, 1.1); tl.to(curP, { opacity: 0, duration: .15 }, 34.85);

  /* ───────── 8 · brand (35–39) */
  tl.to(proj, { ...at(610, 360, .1, 960, 268), opacity: 1, duration: .5, ease: 'power3.in' }, 34.9).to(proj, { opacity: 0, duration: .08, ease: 'none' }, 35.36);
  const mk = px(el('abs', '<img src="assets/brand/logo-titlebar.svg" style="width:148px;height:148px;display:block">'), { left: 886, top: 194 }), halo = px(el('lamp'), { width: 1300, height: 1300, left: 310, top: -382, zIndex: -1, background: 'radial-gradient(closest-side,rgba(56,189,248,.17),rgba(56,189,248,.04) 55%,rgba(56,189,248,0))' });
  gsap.set([mk, halo], { opacity: 0 }); tl.set(mk, { opacity: 1 }, 35.38).fromTo(mk, { scale: 1.22 }, { scale: 1, duration: .7, ease: OUT, immediateRender: false }, 35.38).fromTo(halo, { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1, ease: OUT }, 35.38);
  const wm = px(el('abs', '<img src="assets/brand/logo.svg" style="height:66px;width:auto;display:block;filter:brightness(0) invert(1)">'), { left: 849, top: 380 }); gsap.set(wm, { opacity: 0 }); tl.fromTo(wm, { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 -2% 0 0)', duration: .6, ease: 'power3.inOut' }, 35.55);
  show(head(['VOD Automation'], { ...mid, top: 508, fontSize: 168 }), 35.9, null, 'blur', .12);
  sub('Available in Creator Profiles.', { ...mid, top: 716, fontSize: 50, color: '#b6bcc7' }, 36.3); sub('clippster.app', { ...mid, top: 866, fontSize: 42, color: '#38bdf8' }, 36.6);

  /* text states inside the real UI */
  draws.push((t) => {
    setT(detP, t < 12.78 ? 'Download only. No detection credits used.' : 'Find clips automatically after each download.');
    setT(prV, t < 14.53 ? 'Default Clip Detector' : 'Gaming Stream Clip Detector');
    setT(crV, `${t < 18.29 ? 60 : Math.round(60 + 180 * seg(t, 18.35, 18.85, 'power2.out'))} credits`);
    setT(bigV, `${Math.round(60 * seg(t, 15.2, 15.75, 'power2.out'))} credits`);
  });
  const clock = { t: 0 }, draw = () => draws.forEach((f) => f(tl.time()));
  tl.fromTo(clock, { t: 0 }, { t: D, duration: D, ease: 'none', onUpdate: draw }, 0);
  tl.time(.001); tl.time(0); draw();
  [win, dlg, dl, proj, ctl, big].forEach((e) => e.setAttribute('data-layout-ignore', '')); // real app UI: menus cover rows and cards sit under dialogs by design
  window.__timelines = window.__timelines || {}; window.__timelines.film = tl; window.__draw = draw;
})();
