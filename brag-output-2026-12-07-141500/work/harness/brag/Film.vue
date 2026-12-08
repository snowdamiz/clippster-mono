<template>
  <div class="bg-canvas" style="position:absolute; inset:0">
    <main class="dashboard-panel absolute flex flex-col overflow-hidden rounded-xl border border-line-subtle bg-panel"
      style="left: var(--panel-inset); right: var(--panel-inset); top: var(--panel-inset); bottom: var(--panel-inset)">
      <div class="min-h-0 flex-1"><ContentCalendar class="h-full" /></div>
    </main>
  </div>
  <Teleport to="#overlay"><Overlay /></Teleport>
</template>
<script setup lang="ts">
import ContentCalendar from './patched/ContentCalendar.vue';
import Overlay from './Overlay.vue';
</script>
<style>
  html, body { width: 1280px; height: 720px; }
  #app, #portal { position: fixed; inset: 0; transform-origin: 0 0; transform: var(--cam, none); }
  #portal { pointer-events: none; z-index: 10000; }
  #portal div.fixed.inset-0 { inset: -60% !important; backdrop-filter: none !important; }
  #portal > * { pointer-events: auto; }
  #overlay { position: fixed; inset: 0; z-index: 20000; pointer-events: none; }
  /* Frames are a pure function of time: the timeline drives all motion. */
  #app *, #app *::before, #app *::after, #portal *, #portal *::before, #portal *::after {
    animation: none !important; transition: none !important; caret-color: transparent !important;
  }
</style>
