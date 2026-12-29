<script setup lang="ts">
/** The whole video frame with a movable, resizable rectangle over one part of it. */
import { computed, onMounted, ref, watch } from "vue";
import { clamp } from "../../templates/draw-kit";
import type { TemplateRegion } from "../../templates/types";
import { captureSourceFrame } from "../../templates/clip-analysis";
import { useClipTemplate } from "../../templates/useClipTemplate";

const props = defineProps<{ region: TemplateRegion | null; label: string }>();
const emit = defineEmits<{ change: [region: TemplateRegion] }>();

const MIN_SIZE = 0.08;
const { editor, stage } = useClipTemplate();
const canvasRef = ref<HTMLCanvasElement | null>(null);
const frameRef = ref<HTMLDivElement | null>(null);
/** Follows the pointer during a drag; the project is only changed on release. */
const draft = ref<TemplateRegion | null>(null);
const shown = computed(() => draft.value ?? props.region ?? { x: 0.3, y: 0.3, width: 0.4, height: 0.4 });
const size = computed(() => ({ width: 480, height: Math.round((480 * stage.value.height) / stage.value.width) }));

async function drawFrame() {
	if (editor.playback.getIsPlaying()) return;
	const frame = await captureSourceFrame(editor, editor.playback.getCurrentTime()).catch(() => null);
	const ctx = canvasRef.value?.getContext("2d");
	if (frame && ctx) ctx.drawImage(frame, 0, 0, size.value.width, size.value.height);
}
onMounted(drawFrame);
watch(size, drawFrame, { flush: "post" });

function startDrag(event: PointerEvent, mode: "move" | "resize") {
	const handle = event.currentTarget as HTMLElement;
	const bounds = frameRef.value?.getBoundingClientRect();
	if (!bounds || event.button !== 0) return;
	const from = { ...shown.value };
	handle.setPointerCapture(event.pointerId);

	const move = (e: PointerEvent) => {
		const dx = (e.clientX - event.clientX) / bounds.width;
		const dy = (e.clientY - event.clientY) / bounds.height;
		draft.value =
			mode === "move"
				? { ...from, x: clamp(from.x + dx, 0, 1 - from.width), y: clamp(from.y + dy, 0, 1 - from.height) }
				: {
						...from,
						width: clamp(from.width + dx, MIN_SIZE, 1 - from.x),
						height: clamp(from.height + dy, MIN_SIZE, 1 - from.y),
					};
	};
	const end = () => {
		handle.removeEventListener("pointermove", move);
		handle.removeEventListener("pointerup", end);
		handle.removeEventListener("pointercancel", end);
		if (draft.value) emit("change", draft.value);
		draft.value = null;
	};
	handle.addEventListener("pointermove", move);
	handle.addEventListener("pointerup", end);
	handle.addEventListener("pointercancel", end);
}

const percent = (value: number) => `${value * 100}%`;
</script>

<template>
	<div
		ref="frameRef"
		class="relative touch-none select-none overflow-hidden rounded-md border border-line-subtle bg-surface-sunken"
		:style="{ aspectRatio: `${stage.width} / ${stage.height}` }"
	>
		<canvas ref="canvasRef" :width="size.width" :height="size.height" class="block size-full opacity-60" aria-hidden="true" />
		<div
			class="absolute cursor-move border-2 border-brand bg-brand-soft"
			:class="!region && !draft && 'border-dashed'"
			:style="{ left: percent(shown.x), top: percent(shown.y), width: percent(shown.width), height: percent(shown.height) }"
			@pointerdown.prevent="startDrag($event, 'move')"
		>
			<span class="absolute left-0 top-0 max-w-full truncate bg-brand px-1 text-2xs font-medium leading-4 text-brand-fg">{{ label }}</span>
			<span
				class="absolute bottom-0 right-0 size-3.5 cursor-nwse-resize rounded-tl-sm bg-brand"
				@pointerdown.prevent.stop="startDrag($event, 'resize')"
			/>
		</div>
	</div>
</template>
