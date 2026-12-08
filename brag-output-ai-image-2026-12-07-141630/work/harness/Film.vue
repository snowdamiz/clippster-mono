<script setup lang="ts">
  /**
   * Brag film director. Mounts the REAL Clippster pages (AIImageGenerator, AIImageCreatorSession)
   * inside a scaled app window and drives them with real DOM events + fixture API responses.
   * Everything outside the window (captions, cursor, chips, wipe, end card) is film graphics.
   * window.__render(t) makes each frame a pure function of film time t (seconds).
   */
  import { computed, nextTick, onMounted, reactive, ref } from 'vue';
  import { FastForward, Check } from 'lucide-vue-next';
  import AIImageGenerator from '@/pages/AIImageGenerator.vue';
  import AIImageCreatorSession from '@/pages/AIImageCreatorSession.vue';
  import { steps, FIX } from './fixtures/aiImageApi';

  const WIN_W = 1600;
  const WIN_H = 900;
  const view = ref<'list' | 'session'>('list');
  const winEl = ref<HTMLElement | null>(null);
  const portalHost = ref<HTMLElement | null>(null);
  const S = reactive({
    t: 0,
    cam: { s: 0.86, tx: 0, ty: 0 },
    winOpacity: 1,
    cursor: { x: 1500, y: 980, o: 0, press: 0 },
    ripples: [] as { x: number; y: number; age: number }[],
    caption: null as null | { text: string; accent?: string; p: number; pos?: string },
    chips: [] as { x: number; y: number; label: string; p: number; tone?: string; check?: boolean; dir?: number }[],
    wipe: null as null | { left: number; top: number; w: number; h: number; p: number },
    sped: null as null | { x: number; y: number; p: number; text: string },
    hook: 0,
    end: 0,
    footnote: 0,
  });

  // ---------- math ----------
  const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
  const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
  /** in/out envelope: 0→1 over [a,a+fi], 1→0 over [b-fo,b] */
  const env = (t: number, a: number, b: number, fi = 0.35, fo = 0.3) =>
    t < a || t > b ? 0 : Math.min(easeOut(prog(t, a, a + fi)), 1 - ease(prog(t, b - fo, b)));

  // ---------- DOM helpers ----------
  const $ = (sel: string, root: ParentNode = document) => root.querySelector(sel) as HTMLElement | null;
  function byText(sel: string, text: string): HTMLElement | null {
    const all = Array.from(document.querySelectorAll(sel)) as HTMLElement[];
    return all.find((el) => el.textContent?.replace(/\s+/g, ' ').trim().includes(text)) || null;
  }
  function center(el: Element | null) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function setValue(el: HTMLInputElement | HTMLTextAreaElement | null, v: string) {
    if (!el || el.value === v) return;
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const composer = () => $('aside textarea') as HTMLTextAreaElement | null;
  const sendBtn = () => $('aside button[aria-label="Send message"]');
  const nameInput = () => $('#ai-image-project-name') as HTMLInputElement | null;
  const stageImg = () => $('main img[alt="AI generated result"]');

  // ---------- camera (window-space focus → film point) ----------
  type Cam = { t: number; s: number; wx: number; wy: number; fx?: number; fy?: number };
  const BASE = { s: 0.86, wx: 800, wy: 450, fx: 960, fy: 588 };
  const RAIL = { s: 1.3, wx: 200, wy: 500, fx: 560, fy: 560 };
  const cams: Cam[] = [
    { t: 0, ...BASE },
    { t: 1.9, ...BASE },
    { t: 2.35, s: 1.9, wx: 800, wy: 470, fx: 960, fy: 600 }, // New project dialog
    { t: 3.75, s: 1.9, wx: 800, wy: 470, fx: 960, fy: 600 },
    { t: 4.0, ...RAIL },
    { t: 8.6, ...RAIL },
    { t: 9.2, s: 1.0, wx: 760, wy: 470, fx: 960, fy: 600 }, // whole session
    { t: 11.4, s: 1.0, wx: 760, wy: 470, fx: 960, fy: 600 },
    { t: 12.0, s: 1.1, wx: 1000, wy: 470, fx: 960, fy: 600 }, // result area
    { t: 14.4, s: 1.1, wx: 1000, wy: 470, fx: 960, fy: 600 },
    { t: 15.0, ...RAIL },
    { t: 17.9, ...RAIL },
    { t: 18.6, s: 1.0, wx: 760, wy: 470, fx: 960, fy: 600 },
    { t: 19.2, s: 1.1, wx: 1000, wy: 470, fx: 960, fy: 600 },
    { t: 20.9, s: 1.1, wx: 1000, wy: 470, fx: 960, fy: 600 },
    { t: 21.4, s: 1.5, wx: 1380, wy: 150, fx: 1300, fy: 430 }, // export menu
    { t: 22.35, s: 1.5, wx: 1380, wy: 150, fx: 1300, fy: 430 },
    { t: 22.85, s: 1.3, wx: 200, wy: 700, fx: 560, fy: 600 }, // chat rail: success notice
    { t: 23.6, s: 1.3, wx: 200, wy: 700, fx: 560, fy: 600 },
    { t: 24.3, s: 0.62, wx: 800, wy: 450, fx: 960, fy: 640 },
    { t: 25, s: 0.6, wx: 800, wy: 450, fx: 960, fy: 650 },
  ];
  function camAt(t: number) {
    let a = cams[0],
      b = cams[cams.length - 1];
    for (let i = 0; i < cams.length - 1; i++) {
      if (t >= cams[i].t && t <= cams[i + 1].t) {
        a = cams[i];
        b = cams[i + 1];
        break;
      }
    }
    const k = a === b ? 1 : ease(prog(t, a.t, b.t));
    const L = (x: number, y: number) => x + (y - x) * k;
    const s = L(a.s, b.s),
      wx = L(a.wx, b.wx),
      wy = L(a.wy, b.wy),
      fx = L(a.fx ?? 960, b.fx ?? 960),
      fy = L(a.fy ?? 588, b.fy ?? 588);
    return { s, tx: fx - wx * s, ty: fy - wy * s };
  }

  // ---------- scripted events (fire once, in order) ----------
  type Ev = { t: number; name: string; run: () => any };
  const events: Ev[] = [
    { t: 1.75, name: 'click New project', run: () => byText('button', 'New project')?.click() },
    { t: 3.3, name: 'click Create', run: () => byText('[role="dialog"] button', 'Create')?.click() },
    { t: 3.55, name: 'api createImageSession', run: () => (window as any).__resolveApi('createImageSession', () => JSON.parse(JSON.stringify((window as any).__server.session))) },
    { t: 4.0, name: 'cut → session page', run: async () => { view.value = 'session'; await nextTick(); if (portalHost.value) portalHost.value.innerHTML = ''; document.body.style.pointerEvents = ''; } },
    { t: 6.25, name: 'click Send (brief)', run: () => sendBtn()?.click() },
    { t: 7.1, name: 'api sendImageMessage → ready_to_generate', run: () => (window as any).__resolveApi('sendImageMessage', steps.discoveryReply) },
    { t: 8.75, name: 'click Create image', run: () => byText('aside button', 'Create image')?.click() },
    { t: 10.0, name: 'api prepareImagePrompt', run: () => (window as any).__resolveApi('prepareImagePrompt', steps.prepared) },
    { t: 11.55, name: 'api generateImage → 3 candidates', run: () => (window as any).__resolveApi('generateImage', steps.generated) },
    { t: 16.35, name: 'click Send (revision)', run: () => sendBtn()?.click() },
    { t: 17.15, name: 'api sendImageMessage → ready_to_edit', run: () => (window as any).__resolveApi('sendImageMessage', steps.reviseReply) },
    { t: 17.85, name: 'click Apply changes', run: () => byText('aside button', 'Apply changes')?.click() },
    { t: 18.6, name: 'api prepareImageRevision', run: () => (window as any).__resolveApi('prepareImageRevision', steps.preparedRevision) },
    { t: 19.4, name: 'api reviseImage → revision candidate', run: () => (window as any).__resolveApi('reviseImage', steps.revised) },
    { t: 21.55, name: 'open Export menu', run: () => openExport() },
    { t: 22.0, name: 'hover Save locally', run: () => byText('[role="menuitem"]', 'Save locally')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' })) },
    { t: 22.25, name: 'click Save locally', run: () => byText('[role="menuitem"]', 'Save locally')?.click() },
  ];
  let evIdx = 0;
  const fired: { t: number; name: string; at: number }[] = [];
  (window as any).__fired = fired;

  function openExport() {
    const btn = byText('header button', 'Export') || byText('button', 'Export');
    if (!btn) return;
    // Synthetic pointerdown is ignored by reka's trigger here; Enter is the trigger's real keyboard path.
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  }

  // typing segments
  const typing = [
    { a: 2.2, b: 3.05, text: FIX ? 'Emberfox — Friday stream promo' : '', el: nameInput },
    { a: 4.6, b: 6.05, text: FIX.brief, el: composer },
    { a: 14.9, b: 16.15, text: FIX.revision, el: composer },
  ];

  // cursor path: [t, target]
  type CT = { t: number; at: () => { x: number; y: number } | null };
  const cursorPath: CT[] = [
    { t: 1.45, at: () => ({ x: 1500, y: 1000 }) },
    { t: 1.75, at: () => center(byText('button', 'New project')) },
    { t: 2.0, at: () => center(nameInput()) },
    { t: 3.0, at: () => center(nameInput()) },
    { t: 3.3, at: () => center(byText('[role="dialog"] button', 'Create')) },
    { t: 3.95, at: () => center(byText('[role="dialog"] button', 'Creat')) },
    { t: 4.4, at: () => center(composer()) },
    { t: 6.05, at: () => center(composer()) },
    { t: 6.25, at: () => center(sendBtn()) },
    { t: 8.3, at: () => center(sendBtn()) },
    { t: 8.75, at: () => center(byText('aside button', 'Create image')) || center(sendBtn()) },
    { t: 9.6, at: () => { const c = center($('main')); return c && { x: c.x + 420, y: c.y + 330 }; } },
    { t: 14.6, at: () => { const c = center($('main')); return c && { x: c.x + 420, y: c.y + 330 }; } },
    { t: 14.9, at: () => center(composer()) },
    { t: 16.15, at: () => center(composer()) },
    { t: 16.35, at: () => center(sendBtn()) },
    { t: 17.3, at: () => center(sendBtn()) },
    { t: 17.85, at: () => center(byText('aside button', 'Apply changes')) || center(sendBtn()) },
    { t: 18.3, at: () => { const c = center($('main')); return c && { x: c.x + 420, y: c.y + 330 }; } },
    { t: 21.1, at: () => { const c = center($('main')); return c && { x: c.x + 420, y: c.y + 330 }; } },
    { t: 21.55, at: () => center(byText('button', 'Export')) },
    { t: 21.9, at: () => center(byText('button', 'Export')) },
    { t: 22.25, at: () => center(byText('[role="menuitem"]', 'Save locally')) },
    { t: 22.5, at: () => center(byText('[role="menuitem"]', 'Save locally')) || { x: 1300, y: 600 } },
    { t: 23.4, at: () => ({ x: 1300, y: 700 }) },
  ];
  const clicks = [1.75, 3.3, 6.25, 8.75, 16.35, 17.85, 21.55, 22.25];
  const cursorStore: Record<number, { x: number; y: number }> = {};

  function cursorAt(t: number) {
    if (t < cursorPath[0].t || t > 23.4) return null;
    for (let i = 0; i < cursorPath.length - 1; i++) {
      const a = cursorPath[i],
        b = cursorPath[i + 1];
      if (t >= a.t && t <= b.t) {
        // freeze the start point when the leg begins so each leg is a clean move
        const pa = cursorStore[i] || (cursorStore[i] = a.at() || { x: 960, y: 540 });
        const pb = b.at() || pa;
        const k = ease(prog(t, a.t, Math.min(b.t, a.t + 0.42 + 0.0 * (b.t - a.t))));
        return { x: pa.x + (pb.x - pa.x) * k, y: pa.y + (pb.y - pa.y) * k };
      }
    }
    return cursorPath[cursorPath.length - 1].at();
  }

  // ---------- captions ----------
  const captions = [
    { a: 0.15, b: 1.45, text: 'Promo art from a', accent: 'chat brief' },
    { a: 1.6, b: 3.95, text: 'Start an', accent: 'Image project' },
    { a: 4.1, b: 8.45, text: 'Brief it in', accent: 'plain words', pos: 'right' },
    { a: 8.6, b: 11.45, text: 'It locks the prompt,', accent: 'then creates' },
    { a: 11.6, b: 14.45, text: 'Every detail', accent: 'from the brief' },
    { a: 14.6, b: 17.65, text: 'Ask for', accent: 'one change' },
    { a: 17.8, b: 19.35, text: 'Edit prompt first,', accent: 'then the edit' },
    { a: 19.5, b: 20.95, text: 'Only the', accent: 'background changed' },
    { a: 21.1, b: 23.55, text: 'Export when', accent: "it's right" },
  ];

  // ---------- portal handling: keep teleported dialogs/menus inside the app window ----------
  function adoptPortals() {
    const host = portalHost.value;
    if (!host) return;
    for (const node of Array.from(document.body.children)) {
      if (node.id === 'film' || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') continue;
      if (node.querySelector('[data-reka-popper-content-wrapper]') || node.hasAttribute('data-reka-popper-content-wrapper')) continue;
      host.appendChild(node);
    }
    // Dropdown menus stay in <body> (moving them would blur focus and dismiss them). They are
    // positioned by floating-ui in viewport (= film) px; only scale their content to match the camera.
    const wrap = document.querySelector('body > [data-reka-popper-content-wrapper], body [data-reka-popper-content-wrapper]') as HTMLElement | null;
    if (wrap && winEl.value) {
      const s = winEl.value.getBoundingClientRect().width / WIN_W;
      const inner = wrap.firstElementChild as HTMLElement | null;
      if (inner) { inner.style.transformOrigin = 'top right'; inner.style.scale = String(s); }
    }
  }

  // ---------- frame render ----------
  const births = new WeakMap<Animation, number>();
  async function render(t: number) {
    S.t = t;
    while (evIdx < events.length && events[evIdx].t <= t) {
      const ev = events[evIdx++];
      await ev.run();
      fired.push({ t: ev.t, name: ev.name, at: t });
      await nextTick();
      await new Promise((r) => setTimeout(r, 0));
      await nextTick();
    }
    for (const seg of typing) {
      if (t >= seg.a && t < seg.b + 0.05 && !(seg as any).done) {
        const n = Math.round(seg.text.length * prog(t, seg.a, seg.b));
        setValue(seg.el(), seg.text.slice(0, n));
        if (t >= seg.b) (seg as any).done = true;
      }
    }
    await nextTick();
    adoptPortals();

    Object.assign(S.cam, camAt(t));

    const c = cursorAt(t);
    const clickNow = clicks.find((ct) => t >= ct - 0.12 && t <= ct + 0.1);
    S.cursor = c ? { x: c.x, y: c.y, o: env(t, 1.45, 23.4, 0.25, 0.3), press: clickNow ? 1 : 0 } : { ...S.cursor, o: 0 };
    S.ripples = clicks
      .filter((ct) => t >= ct && t <= ct + 0.5)
      .map((ct) => ({ ...(cursorAt(ct) || { x: 0, y: 0 }), age: (t - ct) / 0.5 }));

    const cap = captions.find((k) => t >= k.a && t <= k.b);
    S.caption = cap ? { text: cap.text, accent: (cap as any).accent, pos: (cap as any).pos, p: env(t, cap.a, cap.b, 0.32, 0.22) } : null;

    S.hook = t < 1.5 ? 1 - ease(prog(t, 1.25, 1.5)) : 0;
    S.end = ease(prog(t, 23.6, 24.2));
    S.winOpacity = (t < 1.5 ? 0 : easeOut(prog(t, 1.5, 1.75))) * (1 - 0.92 * S.end);
    S.footnote = t < 1.6 ? env(t, 0.2, 1.55) : env(t, 11.7, 23.7, 0.4, 0.3);

    // brief → image chips
    S.chips = [];
    const img = stageImg();
    const r = img?.getBoundingClientRect();
    const P = (ix: number, iy: number) => (r ? { x: r.left + (ix / 1536) * r.width, y: r.top + (iy / 864) * r.height } : { x: 0, y: 0 });
    if (r && t >= 12.0 && t <= 14.5) {
      const items = [
        { at: [390, 700], label: 'geometric fox', d: 0 },
        { at: [390, 95], label: 'gaming headset', d: 0.25 },
        { at: [1060, 770], label: 'night-sky mountains', d: 0.5 },
        { at: [1000, 600], label: '"FRIDAY SPEEDRUNS"', d: 0.75 },
      ];
      for (const it of items) S.chips.push({ ...P(it.at[0], it.at[1]), label: it.label, p: env(t, 12.0 + it.d, 14.45, 0.3, 0.25) });
    }
    if (r && t >= 19.9 && t <= 21.0) {
      S.chips.push({ ...P(800, 90), label: 'coral + gold sunset', p: env(t, 19.95, 20.98, 0.3, 0.2), tone: 'warm' });
      S.chips.push({ ...P(390, 700), label: 'fox unchanged', p: env(t, 20.2, 20.98, 0.3, 0.2), check: true });
      S.chips.push({ ...P(1100, 600), label: 'text unchanged', p: env(t, 20.35, 20.98, 0.3, 0.2), check: true });
    }
    // before → after wipe over the real result <img>
    S.wipe = r && t >= 19.4 && t <= 20.4 ? { left: r.left, top: r.top, w: r.width, h: r.height, p: ease(prog(t, 19.55, 20.3)) } : null;

    // compressed-time indicator, anchored to the real stage spinner card
    const spedA = { a: 10.05, b: 11.5, text: 'Sped up · creation usually takes 1–3 minutes' };
    const spedB = { a: 18.65, b: 19.4, text: 'Sped up' };
    const sp = t >= spedA.a && t <= spedA.b ? spedA : t >= spedB.a && t <= spedB.b ? spedB : null;
    if (sp) {
      const m = $('main')?.getBoundingClientRect();
      S.sped = m ? { x: m.left + m.width / 2, y: m.top + m.height * 0.7, p: env(t, sp.a, sp.b, 0.2, 0.15), text: sp.text } : null;
    } else S.sped = null;

    await nextTick();
    // deterministic CSS animations/transitions: seek every animation to (t - first seen)
    for (const a of document.getAnimations()) {
      if (!births.has(a)) births.set(a, t);
      a.pause();
      a.currentTime = (t - (births.get(a) as number)) * 1000;
    }
    // wait for images
    const imgs = Array.from(document.images).filter((i) => !i.complete);
    await Promise.all(imgs.map((i) => new Promise((res) => ((i.onload = res), (i.onerror = res)))));
    return { view: view.value, pending: (window as any).__pendingApi() };
  }
  (window as any).__render = render;
  (window as any).__ready = false;

  onMounted(async () => {
    await document.fonts.ready;
    (window as any).__ready = true;
  });

  const winStyle = computed(() => ({
    transform: `translate(${S.cam.tx}px, ${S.cam.ty}px) scale(${S.cam.s})`,
    opacity: S.winOpacity,
  }));
</script>

<template>
  <div class="film">
    <div class="bg" />
    <div class="glow g1" />
    <div class="glow g2" />

    <div ref="winEl" class="win" :style="winStyle">
      <div class="titlebar">
        <img src="/logo-titlebar.svg" alt="" class="tb-mark" />
        <img src="/logo.svg" alt="Clippster" class="tb-word" />
      </div>
      <div class="app" style="--titlebar-height: 0px">
        <AIImageGenerator v-if="view === 'list'" />
        <AIImageCreatorSession v-else />
      </div>
      <div ref="portalHost" class="portal-host" />
    </div>

    <!-- wipe: previous (night) image over the real revised <img> -->
    <div
      v-if="S.wipe"
      class="wipe"
      :style="{ left: S.wipe.left + 'px', top: S.wipe.top + 'px', width: S.wipe.w + 'px', height: S.wipe.h + 'px', clipPath: `inset(0 0 0 ${S.wipe.p * 100}%)` }"
    >
      <img src="/brag-fixtures/sample-night-a.png" alt="" />
      <div class="wipe-edge" :style="{ left: `calc(${S.wipe.p * 100}% - 2px)`, opacity: S.wipe.p > 0 && S.wipe.p < 1 ? 1 : 0 }" />
    </div>

    <div
      v-for="(chip, i) in S.chips"
      :key="i"
      class="chip"
      :class="{ warm: chip.tone === 'warm' }"
      :style="{ left: chip.x + 'px', top: chip.y + 'px', opacity: chip.p, transform: `translate(-50%, calc(-50% + ${(1 - chip.p) * 14}px)) scale(${0.9 + 0.1 * chip.p})` }"
    >
      <span v-if="chip.tone === 'warm'" class="sw"><i style="background:#ff6b6b" /><i style="background:#ffc44d" /></span>
      <Check v-else-if="chip.check" class="ck" />
      <span v-else class="dot" />
      {{ chip.label }}
    </div>

    <div
      v-if="S.sped"
      class="sped"
      :style="{ left: S.sped.x + 'px', top: S.sped.y + 'px', opacity: S.sped.p }"
    >
      <FastForward class="ff" /> {{ S.sped.text }}
    </div>

    <!-- hook -->
    <div v-if="S.hook > 0" class="hook" :style="{ opacity: S.hook }">
      <div class="hook-frame" :style="{ transform: `scale(${1.04 - 0.04 * ease(prog(S.t, 0, 1.5))})` }">
        <img src="/brag-fixtures/sample-sunset-a.png" alt="" />
      </div>
    </div>

    <!-- end card -->
    <div v-if="S.end > 0" class="endcard" :style="{ opacity: S.end }">
      <div class="brand" :style="{ transform: `translateY(${(1 - S.end) * 18}px)` }">
        <img src="/logo-titlebar.svg" alt="" class="end-mark" />
        <img src="/logo.svg" alt="Clippster" class="end-word" />
      </div>
      <div class="end-title" :style="{ opacity: ease(prog(S.t, 23.9, 24.3)) }">AI Image Creator</div>
    </div>

    <div class="scrim" :style="{ opacity: (S.end > 0 ? 1 - S.end : 1) * (S.caption?.pos === 'right' ? 0 : 1) }" />
    <div class="rscrim" :style="{ opacity: S.caption?.pos === 'right' ? S.caption.p : 0 }" />
    <div
      v-if="S.caption"
      class="caption"
      :class="S.caption.pos === 'right' ? 'right' : ''"
      :style="{ opacity: S.caption.p, transform: S.caption.pos === 'right' ? `translateX(${(1 - S.caption.p) * 30}px)` : `translate(-50%, ${(1 - S.caption.p) * 22}px)` }"
    >
      {{ S.caption.text }}<br v-if="S.caption.pos === 'right'" /> <span class="accent">{{ S.caption.accent }}</span>
    </div>

    <div class="foot" :style="{ opacity: S.footnote }">Sample artwork · fixture images, not a live generation run</div>

    <!-- cursor -->
    <div v-for="(rp, i) in S.ripples" :key="'r' + i" class="ripple" :style="{ left: rp.x + 'px', top: rp.y + 'px', opacity: 1 - rp.age, transform: `translate(-50%,-50%) scale(${0.4 + rp.age * 1.4})` }" />
    <svg
      v-if="S.cursor.o > 0"
      class="cursor"
      :style="{ left: S.cursor.x + 'px', top: S.cursor.y + 'px', opacity: S.cursor.o, transform: `scale(${S.cursor.press ? 0.86 : 1})` }"
      width="30" height="30" viewBox="0 0 24 24"
    >
      <path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.7 20.6 L11.8 14.2 L18 14.2 Z" fill="#fff" stroke="#0a0c10" stroke-width="1.4" stroke-linejoin="round" />
    </svg>
  </div>
</template>

<style>
  .film { position: relative; width: 1920px; height: 1080px; overflow: hidden; font-family: 'Inter Variable', Inter, sans-serif; }
  .bg { position: absolute; inset: 0; background: radial-gradient(1200px 700px at 50% 120%, #11161f 0%, #0a0c10 60%); }
  .glow { position: absolute; border-radius: 50%; filter: blur(80px); opacity: .35; }
  .g1 { width: 700px; height: 500px; left: -150px; top: 380px; background: rgba(167,139,250,.35); }
  .g2 { width: 700px; height: 500px; right: -180px; top: -120px; background: rgba(56,189,248,.28); }
  .win { position: absolute; left: 0; top: 0; width: 1600px; height: 900px; transform-origin: 0 0; border-radius: 14px; overflow: hidden;
         background: var(--canvas); box-shadow: 0 40px 120px -20px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.09); display: flex; flex-direction: column; }
  .titlebar { height: 34px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px; background: var(--canvas); border-bottom: 1px solid var(--line-subtle); }
  .tb-mark { width: 18px; height: 18px; border-radius: 5px; }
  .tb-word { height: 13px; filter: brightness(0) invert(1); opacity: .9; }
  .app { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--panel); }
  .app ::-webkit-scrollbar { display: none; }
  .portal-host { position: absolute; inset: 0; pointer-events: none; }
  .portal-host > * { pointer-events: auto; }
  .scrim { position: absolute; left: 0; right: 0; top: 0; height: 250px; background: linear-gradient(#0a0c10 0%, rgba(10,12,16,.88) 45%, rgba(10,12,16,0) 100%); pointer-events: none; }
  .caption { position: absolute; left: 50%; top: 62px; white-space: nowrap; font-size: 66px; font-weight: 720; letter-spacing: -0.035em; color: #eef0f4; }
  .caption.right { left: 1010px; top: 200px; font-size: 76px; line-height: 1.08; white-space: normal; width: 820px; }
  .rscrim { position: absolute; left: 900px; top: 0; right: 0; height: 520px; background: radial-gradient(700px 360px at 60% 40%, rgba(10,12,16,.75), rgba(10,12,16,0)); pointer-events: none; }
  .caption .accent { background: linear-gradient(90deg, #38bdf8, #a78bfa); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .foot { position: absolute; right: 34px; bottom: 26px; font-size: 17px; color: #8b93a3; letter-spacing: .01em; background: rgba(10,12,16,.7); padding: 6px 12px; border-radius: 8px; }
  .chip { position: absolute; display: flex; align-items: center; gap: 10px; padding: 9px 16px; font-size: 22px; font-weight: 600; color: #eef0f4; white-space: nowrap;
          background: rgba(14,16,21,.86); border: 1.5px solid rgba(56,189,248,.55); border-radius: 999px; box-shadow: 0 10px 30px rgba(0,0,0,.45); backdrop-filter: blur(6px); }
  .chip.warm { border-color: rgba(255,170,90,.8); }
  .chip .dot { width: 10px; height: 10px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 0 4px rgba(56,189,248,.25); }
  .chip .ck { width: 20px; height: 20px; color: #34d399; }
  .chip .sw { display: flex; gap: 3px; } .chip .sw i { width: 14px; height: 14px; border-radius: 4px; display: block; }
  .sped { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 999px; font-size: 21px; font-weight: 600;
          color: #eef0f4; background: rgba(167,139,250,.16); border: 1.5px solid rgba(167,139,250,.5); white-space: nowrap; }
  .sped .ff { width: 22px; height: 22px; color: #a78bfa; }
  .wipe { position: absolute; overflow: hidden; border-radius: 12px; }
  .wipe img { width: 100%; height: 100%; display: block; }
  .wipe-edge { position: absolute; top: 0; bottom: 0; width: 4px; background: #fff; box-shadow: 0 0 24px 6px rgba(255,220,160,.8); }
  .hook { position: absolute; inset: 0; display: grid; place-items: center; background: #0a0c10; padding-top: 110px; }
  .hook-frame { width: 1340px; height: 754px; border-radius: 18px; overflow: hidden; box-shadow: 0 40px 120px -20px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.1); }
  .hook-frame img { width: 100%; height: 100%; display: block; }
  .endcard { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: rgba(10,12,16,.9); }
  .brand { display: flex; align-items: center; gap: 22px; }
  .end-mark { width: 92px; height: 92px; border-radius: 24px; }
  .end-word { height: 66px; filter: brightness(0) invert(1); }
  .end-title { font-size: 54px; line-height: 1.25; padding: 0 6px 6px; font-weight: 700; letter-spacing: -0.03em; margin-top: 18px;
               background: linear-gradient(90deg, #38bdf8, #a78bfa); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .end-sub { font-size: 30px; color: #959dab; font-weight: 500; }
  .cursor { position: absolute; margin: -3px 0 0 -5px; transform-origin: 4px 3px; filter: drop-shadow(0 3px 6px rgba(0,0,0,.5)); }
  .ripple { position: absolute; width: 60px; height: 60px; border-radius: 50%; border: 3px solid rgba(56,189,248,.9); }
</style>
