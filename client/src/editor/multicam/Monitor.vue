<script setup lang="ts">
  import { onMounted, onUnmounted, ref, watch } from 'vue';
  import { useEditor } from '../composables/useEditor';
  defineOptions({ inheritAttrs: false });
  const props = defineProps<{ url: string; start: number }>();
  const emit = defineEmits<{ ready: []; failed: [] }>();
  const error = ref(false);
  watch(error, (value) => {
    if (value) emit('failed');
  });
  function ready() {
    follow();
    const v = video.value;
    if (v && !v.seeking && v.readyState >= 2 && !error.value) emit('ready');
  }
  const { editor } = useEditor({ subscribe: false });
  const video = ref<HTMLVideoElement>();
  let unsubscribe: (() => void) | undefined;
  function follow() {
    const v = video.value,
      p = editor.playback;
    if (!v || !v.readyState || error.value) return;
    const target = p.getCurrentTime() + props.start,
      time = Math.min(v.duration, Math.max(0, target)),
      playing = target >= 0 && target < v.duration && p.getIsPlaying();
    if (!playing && !v.paused) v.pause();
    const drift = time - v.currentTime;
    const distance = Math.abs(drift);
    const seekThreshold = 0.06;
    if (!v.seeking && distance > (playing ? seekThreshold : 0.001)) v.currentTime = Math.max(0, time);
    // Small corrections avoid forcing all 16 decoders to seek on a busy frame.
    const correction = playing && distance > 0.018 && distance <= seekThreshold ? Math.sign(drift) * 0.05 : 0;
    const rate = Math.max(0.0625, Math.min(16, p.getPlaybackRate() + correction));
    if (v.playbackRate !== rate) v.playbackRate = rate;
    if (playing && v.paused && !v.ended)
      v.play().catch((e) => {
        if (e.name !== 'AbortError') error.value = true;
      });
  }
  watch(
    () => props.url,
    () => (error.value = false)
  );
  watch(() => props.start, follow);
  onMounted(() => (unsubscribe = editor.playback.subscribe(follow)));
  onUnmounted(() => {
    unsubscribe?.();
    video.value?.pause();
  });
</script>
<template>
  <video
    v-bind="$attrs"
    ref="video"
    class="size-full object-contain"
    muted
    playsinline
    preload="auto"
    :src="url"
    @loadedmetadata="follow"
    @seeked="ready"
    @loadeddata="ready"
    @error="error = true"
  />
  <span v-if="error" class="absolute inset-0 grid place-content-center bg-black text-xs text-white">
    Preview unavailable
  </span>
</template>
