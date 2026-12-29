<script setup lang="ts">
/** A template drawn over a stand-in clip. Still by default, moving while `playing`. */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { loadTemplateFonts } from "../../templates/render";
import { drawTemplateSample, SAMPLE_DURATION, SAMPLE_STILL_TIME } from "../../templates/sample";
import type { ClipTemplate } from "../../templates/types";

const props = withDefaults(defineProps<{ template: ClipTemplate; playing?: boolean; width?: number }>(), { width: 180 });

const FRAME_MS = 1000 / 24;
const canvasRef = ref<HTMLCanvasElement | null>(null);
let rafId = 0;
let time = 0;
let mounted = false;

async function draw(at: number) {
	const ctx = canvasRef.value?.getContext("2d");
	if (ctx) await drawTemplateSample(ctx, props.template, at);
}

function play() {
	let last = performance.now();
	const tick = (now: number) => {
		rafId = requestAnimationFrame(tick);
		if (now - last < FRAME_MS) return;
		time = (time + Math.min(0.1, (now - last) / 1000)) % SAMPLE_DURATION;
		last = now;
		void draw(time);
	};
	rafId = requestAnimationFrame(tick);
}

async function restart() {
	cancelAnimationFrame(rafId);
	const { template } = props;
	await loadTemplateFonts(template);
	if (!mounted || template !== props.template) return;
	cancelAnimationFrame(rafId);
	time = 0;
	if (props.playing) play();
	else await draw(SAMPLE_STILL_TIME);
}

onMounted(() => {
	mounted = true;
	void restart();
});
watch([() => props.template, () => props.playing], restart);
onBeforeUnmount(() => {
	mounted = false;
	cancelAnimationFrame(rafId);
});
</script>

<template>
	<canvas
		ref="canvasRef"
		:width="width"
		:height="Math.round((width * 16) / 9)"
		class="block size-full"
		role="img"
		:aria-label="`${template.name} template`"
	/>
</template>
