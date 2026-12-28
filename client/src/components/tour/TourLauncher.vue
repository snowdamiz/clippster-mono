<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRoute } from 'vue-router';
  import { CircleHelp, X } from 'lucide-vue-next';
  import { useAppTour } from '@/composables/useAppTour';
  import type { TourId } from '@clippster/app-tour';

  const { tourRestartOptions, restartTour } = useAppTour();
  const route = useRoute();
  const dialog = ref<HTMLDialogElement>();
  const query = ref('');
  const results = computed(() => {
    const area = route.path.split('/')[1];
    const related: Record<string, string[]> = {
      'overlay-creator': ['overlay_'],
      studio: ['recording', 'overlay_studio'],
      'ai-image': ['ai_image', 'thumbnail'],
      'ai-video': ['ai_video'],
      'video-editor': ['page_video_editor', 'multicam', 'director'],
      projects: ['page_projects', 'manual_clip', 'detection', 'build'],
      creators: ['page_creators', 'automation'],
      clips: ['build', 'publish'],
    };
    const priority = (id: string) => Number(related[area]?.some((prefix) => id.startsWith(prefix)) ?? false);
    return tourRestartOptions.value
      .filter((item) =>
        (item.label + ' ' + item.desc).toLowerCase().includes(query.value.trim().toLowerCase())
      )
      .sort((a, b) => priority(b.id) - priority(a.id));
  });
  function start(id: TourId) {
    dialog.value?.close();
    restartTour(id);
  }
</script>
<template>
  <button
    v-if="tourRestartOptions.length"
    class="mr-1 rounded p-1.5 hover:bg-surface-raised hover:text-fg"
    title="App tours"
    aria-label="App tours"
    @click="
      query = '';
      dialog?.showModal();
    "
  >
    <CircleHelp :size="15" />
  </button>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="m-auto w-[420px] max-w-[92vw] rounded-xl border border-line-strong bg-surface-raised p-5 text-fg shadow-lg backdrop:bg-black/50"
      aria-label="App tours"
    >
      <header class="mb-4 flex items-center justify-between">
        <h2 class="text-lg font-semibold">App tours</h2>
        <button aria-label="Close" @click="dialog?.close()"><X :size="16" /></button>
      </header>
      <input
        v-model="query"
        autofocus
        type="search"
        aria-label="Search tours"
        placeholder="Search tours"
        class="mb-2 w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-sm"
      />
      <div class="max-h-[56vh] overflow-y-auto">
        <button
          v-for="item in results"
          :key="item.id"
          class="block w-full rounded-lg p-2 text-left text-sm hover:bg-white/5"
          @click="start(item.id)"
        >
          {{ item.label }}
          <span class="block text-xs text-fg-muted">{{ item.desc }}</span>
        </button>
        <p v-if="!results.length" class="p-2 text-sm text-fg-muted">No matching tours</p>
      </div>
    </dialog>
  </Teleport>
</template>
