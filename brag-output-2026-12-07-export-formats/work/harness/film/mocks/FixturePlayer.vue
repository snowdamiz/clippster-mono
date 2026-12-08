<script setup lang="ts">
  /**
   * Harness stand-in for HyperframesPlayer: same emits and exposed methods
   * (play/pause/seek), but it plays the fixture master file instead of
   * running a Hyperframes composition in an iframe.
   */
  import { onMounted, ref } from 'vue';
  defineProps<{ src: string; revision?: number; selectedLayer?: unknown }>();
  const emit = defineEmits<{
    ready: [];
    timeupdate: [time: number];
    playing: [value: boolean];
    error: [message: string];
    'select-layer': [value: unknown];
    layers: [value: unknown];
  }>();
  const video = ref<HTMLVideoElement | null>(null);
  onMounted(() => {
    (window as any).__filmPlayer = video.value;
  });
  defineExpose({
    play: () => void video.value?.play(),
    pause: () => video.value?.pause(),
    seek: (t: number) => {
      if (video.value) video.value.currentTime = t;
    },
  });
</script>

<template>
  <video
    ref="video"
    data-film="player"
    src="/media/lantern-street-ep4.webm"
    class="size-full object-contain"
    muted
    playsinline
    preload="auto"
    @loadeddata="emit('ready')"
    @timeupdate="emit('timeupdate', ($event.target as HTMLVideoElement).currentTime)"
    @play="emit('playing', true)"
    @pause="emit('playing', false)"
  />
</template>
