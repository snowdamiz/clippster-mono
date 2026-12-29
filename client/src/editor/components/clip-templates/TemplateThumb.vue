<script setup lang="ts">
/** A template drawn over the user's clip. Still by default, moving while `playing`. */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { drawTemplatePreview, previewStillTime } from "../../templates/preview";
import { loadTemplateFonts } from "../../templates/render";
import type { ClipTemplate } from "../../templates/types";
import { usePreviewClip } from "../../templates/usePreviewClip";

const props = withDefaults(defineProps<{ template: ClipTemplate; playing?: boolean; width?: number }>(), { width: 180 });

const FRAME_MS = 1000 / 24;
const clip = usePreviewClip();
const canvasRef = ref<HTMLCanvasElement | null>(null);
let rafId = 0;
let time = 0;
let fontsReady = false;

function draw() {
	const ctx = canvasRef.value?.getContext("2d");
	if (!ctx || !clip.value || !fontsReady) return;
	void drawTemplatePreview(ctx, props.template, clip.value, props.playing ? time : previewStillTime(clip.value));
}

function play() {
	let last = performance.now();
	const tick = (now: number) => {
		rafId = requestAnimationFrame(tick);
		if (now - last < FRAME_MS || !clip.value) return;
		time = (time + Math.min(0.1, (now - last) / 1000)) % clip.value.duration;
		last = now;
		draw();
	};
	rafId = requestAnimationFrame(tick);
}

async function restart() {
	cancelAnimationFrame(rafId);
	time = 0;
	fontsReady = false;
	const { template } = props;
	await loadTemplateFonts(template);
	if (template !== props.template || !canvasRef.value) return;
	fontsReady = true;
	cancelAnimationFrame(rafId);
	if (props.playing) play();
	else draw();
}

onMounted(restart);
watch([() => props.template, () => props.playing], restart);
// A playing preview picks the new clip up by itself.
watch(clip, () => {
	if (!props.playing) draw();
});
onBeforeUnmount(() => cancelAnimationFrame(rafId));
</script>

<template>
	<canvas
		ref="canvasRef"
		:width="width"
		:height="Math.round((width * 16) / 9)"
		class="block size-full"
		:class="!clip && 'skeleton'"
		role="img"
		:aria-label="`${template.name} template`"
	/>
</template>
