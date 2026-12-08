<template>
  <!-- Hero: the real finished clip, playing, before it becomes a sidebar row. -->
  <div class="absolute inset-0 bg-canvas" :style="{ opacity: ov.scrim }" />
  <div
    v-if="ov.headline > 0"
    class="absolute left-0 right-0 text-center"
    :style="{ top: '84px', opacity: ov.headline, transform: `translateY(${(1 - ov.headline) * 8}px)` }"
  >
    <p class="brag-eyebrow">Content calendar · Clippster</p>
    <h1 class="brag-headline">One clip. <span class="text-brand">Three platforms.</span> Your times.</h1>
  </div>
  <div
    v-show="ov.hero.o > 0"
    class="absolute overflow-hidden border border-line-strong bg-surface-sunken shadow-[var(--shadow-lg)]"
    :style="{ left: ov.hero.x + 'px', top: ov.hero.y + 'px', width: ov.hero.w + 'px', height: ov.hero.h + 'px', borderRadius: ov.hero.r + 'px', opacity: ov.hero.o }"
  >
    <video id="hero-video" src="/brag/clip.mp4" muted playsinline preload="auto" class="size-full object-cover" />
    <div
      class="absolute bottom-0 left-0 right-0 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 text-sm"
      :style="{ opacity: ov.heroMeta }"
    >
      <span class="font-medium text-white">Octane wins with one gun</span>
      <span class="text-white/60">· Apex stream VODs · 0:18 · 16:9</span>
    </div>
  </div>

  <!-- Right-column captions beside the dialog (soft scrim keeps them clear of the dimmed calendar) -->
  <div class="absolute inset-y-0 right-0" :style="{ left: '736px', opacity: ov.sideScrim, background: 'linear-gradient(90deg, rgba(10,12,16,0) 0%, rgba(10,12,16,0.82) 18%, rgba(10,12,16,0.82) 100%)' }" />
  <div
    v-for="c in ov.side"
    :key="c.title"
    class="absolute"
    :style="{ left: '790px', width: '440px', top: '262px', opacity: c.o, transform: `translateY(${(1 - c.o) * 10}px)` }"
  >
    <p v-if="c.step" class="brag-eyebrow mb-3">{{ c.step }}</p>
    <h2 class="brag-side-title">{{ c.title }}</h2>
    <p v-if="c.sub" class="brag-side-sub">{{ c.sub }}</p>
  </div>

  <!-- Bottom pill captions over empty calendar rows -->
  <div
    v-for="p in ov.pills"
    :key="p.text"
    class="brag-pill absolute"
    :style="{ left: p.x + 'px', top: p.y + 'px', opacity: p.o, transform: `translate(-50%, ${(1 - p.o) * 8}px)` }"
    v-html="p.html"
  />

  <!-- Mirror of components/Toast.vue markup (bottom-right viewport) -->
  <div class="fixed bottom-4 right-4 z-[10100] flex w-[360px] flex-col gap-2">
    <div
      v-for="t in ov.toasts.filter((x) => x.o > 0)"
      :key="t.title"
      class="toast-root group relative flex items-start gap-3 rounded-xl bg-surface-raised py-3 pl-3.5 pr-10 shadow-[var(--shadow-lg)]"
      :style="{ opacity: t.o, transform: `translateX(${(1 - t.o) * 16}px)` }"
    >
      <span class="mt-px grid size-5 shrink-0 place-items-center text-success">
        <CheckCircle2 class="size-[18px]" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium leading-5 text-fg">{{ t.title }}</p>
      </div>
    </div>
  </div>

  <!-- End card -->
  <div v-if="ov.end > 0" class="absolute left-[784px] top-[560px] -translate-x-1/2" :style="{ opacity: ov.end }">
    <div class="brag-endcard">
      <div class="flex items-center gap-3">
        <img src="/logo-titlebar.svg" alt="" class="size-9 rounded-[10px]" />
        <img src="/logo.svg" alt="Clippster" class="h-7 w-auto brightness-0 invert" />
      </div>
      <p class="brag-end-line">Drag a clip. Pick the accounts. <span class="text-brand">Pick the times.</span></p>
    </div>
  </div>

  <!-- Click ripple + cursor -->
  <div
    v-if="ov.ripple.o > 0"
    class="absolute rounded-full border-2 border-brand"
    :style="{ left: ov.ripple.x - ov.ripple.r + 'px', top: ov.ripple.y - ov.ripple.r + 'px', width: ov.ripple.r * 2 + 'px', height: ov.ripple.r * 2 + 'px', opacity: ov.ripple.o }"
  />
  <svg
    v-if="ov.cursor.o > 0"
    class="absolute"
    width="24" height="24" viewBox="0 0 24 24"
    :style="{ left: ov.cursor.x - 3 + 'px', top: ov.cursor.y - 2 + 'px', opacity: ov.cursor.o, transform: `scale(${ov.cursor.down ? 0.88 : 1})`, transformOrigin: '3px 2px', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.55))' }"
  >
    <path d="M3 2 L3 19 L7.6 14.8 L10.6 21.4 L13.6 20.1 L10.7 13.6 L17 13.6 Z" fill="#fff" stroke="#0b0d11" stroke-width="1.4" stroke-linejoin="round" />
  </svg>
</template>

<script setup lang="ts">
import { CheckCircle2 } from 'lucide-vue-next';
import { ov } from './ov';
</script>

<style>
.brag-eyebrow { font-size: 13px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: var(--fg-subtle); }
.brag-headline { margin-top: 10px; font-size: 44px; line-height: 1.1; font-weight: 650; letter-spacing: -0.025em; color: var(--fg); }
.brag-side-title { font-size: 38px; line-height: 1.12; font-weight: 650; letter-spacing: -0.022em; color: var(--fg); }
.brag-side-sub { margin-top: 14px; font-size: 20px; line-height: 1.4; color: var(--fg-muted); }
.brag-pill {
  white-space: nowrap; padding: 12px 22px; border-radius: 14px; font-size: 24px; font-weight: 600; letter-spacing: -0.012em;
  color: var(--fg); background: rgba(19, 22, 28, 0.94); box-shadow: 0 0 0 1px var(--line-strong), 0 18px 40px rgba(0,0,0,.45);
}
.brag-pill .muted { color: var(--fg-muted); font-weight: 500; }
.brag-endcard {
  display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 22px 34px; border-radius: 18px;
  background: rgba(19, 22, 28, 0.96); box-shadow: 0 0 0 1px var(--line-strong), 0 24px 60px rgba(0,0,0,.5);
}
.brag-end-line { font-size: 26px; font-weight: 600; letter-spacing: -0.015em; color: var(--fg); white-space: nowrap; }
</style>
