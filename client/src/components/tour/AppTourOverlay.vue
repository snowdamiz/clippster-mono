<script setup lang="ts">
  import { watch, onUnmounted } from 'vue';
  import { useRoute } from 'vue-router';
  import { showFrame, type TourId } from '@clippster/app-tour';
  import '../../../../packages/app-tour/src/player.css';
  import { useAppTour } from '@/composables/useAppTour';
  import { liveAnchor } from './liveAnchor';
  import { useAuthStore } from '@/stores/auth';

  const scenes = import.meta.glob<string>('./practice/*.jpg', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const { frame, active, close, maybeStartPageTour, accessRevision, conflict } = useAppTour();
  const auth = useAuthStore();
  const route = useRoute();

  watch(() => auth.user?.id, close, { flush: 'sync' });
  watch(
    () => auth.user?.subscription?.end_date,
    (end, _, cleanup) => {
      if (!end) return;
      let timer: number;
      function schedule() {
        const delay = Date.parse(end!) - Date.now();
        if (delay > 0) timer = window.setTimeout(schedule, Math.min(delay, 2147483647));
        else accessRevision.value++;
      }
      schedule();
      cleanup(() => clearTimeout(timer));
    },
    { immediate: true }
  );

  watch(
    frame,
    (value, _, cleanup) => {
      if (!value) {
        if (active.value) close();
        return;
      }
      cleanup(
        showFrame({
          ...value,
          anchor: liveAnchor(value.step, route.path),
          image: scenes['./practice/' + value.step.scene + '.jpg'],
        })
      );
    },
    { immediate: true, flush: 'post' }
  );

  const introductions: Record<string, TourId> = {
    '/video-editor': 'page_video_editor',
    '/design-studio': 'page_image_editor',
    '/ai-image': 'ai_image',
    '/ai-video': 'ai_video',
    '/studio/record': 'recording',
    '/download-audio': 'audio',
    '/prompts': 'prompts',
  };
  watch(
    () => route.path,
    (path, _, cleanup) => {
      conflict.value = false;
      if (introductions[path]) maybeStartPageTour(introductions[path]);
      if (!path.startsWith('/overlay-creator')) return;
      // The editor only renders the recovery action after an actual version conflict.
      function inspect() {
        const copy = document.querySelector('.overlay-editor [role="status"] + button');
        const visible = copy?.textContent?.trim() === 'Save a copy';
        if (visible && !conflict.value) {
          conflict.value = true;
          maybeStartPageTour('overlay_conflict');
        } else if (!visible) conflict.value = false;
        if (
          path === '/overlay-creator' &&
          Array.from(document.querySelectorAll('.py-20')).some((el) =>
            el.textContent?.includes('No overlay projects yet')
          )
        )
          maybeStartPageTour('overlay_first');
      }
      const observer = new MutationObserver(inspect);
      observer.observe(document.body, { childList: true, subtree: true });
      inspect();
      cleanup(() => observer.disconnect());
    },
    { immediate: true, flush: 'post' }
  );
  onUnmounted(close);
</script>

<template><slot /></template>
