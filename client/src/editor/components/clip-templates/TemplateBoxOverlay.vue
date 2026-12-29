<script setup lang="ts">
/**
 * Outlines and dragging for a template's video boxes on the preview canvas.
 * PreviewOverlay forwards pointer events here when no text, caption or sticker is hit.
 */
import { computed, onBeforeUnmount, ref } from "vue";
import { clamp } from "../../templates/draw-kit";
import { canvasToDesign, designToCanvas, measureTemplateBoxes } from "../../templates/render";
import type { DrawnTemplateBox, TemplatePoint } from "../../templates/types";
import { useClipTemplate } from "../../templates/useClipTemplate";

const props = defineProps<{ canvasRef: HTMLCanvasElement | null; canvasWidth: number; canvasHeight: number; time: number }>();

const { editor, state, template, duration, stage, peak, selectedBox, updateBox, setMark } = useClipTemplate();
const hoveredBox = ref<DrawnTemplateBox["id"] | null>(null);
const canvas = computed(() => ({ width: props.canvasWidth, height: props.canvasHeight }));

const measure = () =>
	state.value ? measureTemplateBoxes({ state: state.value, time: props.time, duration: duration.value, stage: stage.value }) : [];
/** Measured only while there is an outline to draw, so playback stays free of it. */
const outlined = computed(() =>
	hoveredBox.value || selectedBox.value
		? measure().filter((box) => box.id === hoveredBox.value || box.id === selectedBox.value)
		: [],
);
const labelFor = (id: string) => template.value?.boxes.find((box) => box.id === id)?.label ?? "";
const toPoints = (box: DrawnTemplateBox) =>
	box.corners.map((corner) => designToCanvas(corner, canvas.value)).map(({ x, y }) => `${x},${y}`).join(" ");

const mark = computed(() => {
	const at = state.value?.mark ?? template.value?.mark;
	const age = props.time - peak.value;
	if (!at || age < 0 || age > (template.value?.markSeconds ?? Infinity)) return null;
	return designToCanvas(at, canvas.value);
});

function pointAt(event: MouseEvent): TemplatePoint | null {
	const bounds = props.canvasRef?.getBoundingClientRect();
	if (!bounds?.width) return null;
	return canvasToDesign(
		{
			x: ((event.clientX - bounds.left) / bounds.width) * props.canvasWidth,
			y: ((event.clientY - bounds.top) / bounds.height) * props.canvasHeight,
		},
		canvas.value,
	);
}

function isInside(box: DrawnTemplateBox, point: TemplatePoint): boolean {
	let inside = false;
	box.corners.forEach((a, i) => {
		const b = box.corners[(i + 3) % 4]!;
		if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
			inside = !inside;
		}
	});
	return inside;
}

const boxAt = (point: TemplatePoint) => measure().reverse().find((box) => isInside(box, point)) ?? null;

let stopDrag: (() => void) | null = null;
let dragCount = 0;

function drag(onMove: (point: TemplatePoint, mergeKey: string) => void) {
	stopDrag?.();
	// A key per drag keeps every drag its own undo step.
	const mergeKey = `drag:${++dragCount}`;
	const move = (event: MouseEvent) => {
		const point = pointAt(event);
		if (point) onMove(point, mergeKey);
	};
	stopDrag = () => {
		window.removeEventListener("mousemove", move);
		window.removeEventListener("mouseup", stop);
		window.removeEventListener("blur", stop);
		editor.setInteractiveDrag(false);
		stopDrag = null;
	};
	const stop = () => stopDrag?.();
	window.addEventListener("mousemove", move);
	window.addEventListener("mouseup", stop);
	window.addEventListener("blur", stop);
	editor.setInteractiveDrag(true);
}

function press(event: MouseEvent) {
	const start = pointAt(event);
	const box = start && state.value && event.button === 0 ? boxAt(start) : null;
	selectedBox.value = box?.id ?? null;
	if (!start || !box) return;
	const from = state.value?.boxes[box.id] ?? {};
	drag((point, mergeKey) =>
		updateBox(
			box.id,
			{
				panX: clamp((from.panX ?? 0) - (point.x - start.x) / box.regionWidth, -box.maxPanX, box.maxPanX),
				panY: clamp((from.panY ?? 0) - (point.y - start.y) / box.regionHeight, -box.maxPanY, box.maxPanY),
			},
			mergeKey,
		),
	);
}

function pressMark(event: MouseEvent) {
	if (event.button !== 0) return;
	drag((point, mergeKey) => setMark({ x: clamp(point.x, 100, 980), y: clamp(point.y, 100, 1820) }, mergeKey));
}

function hover(event: MouseEvent | null) {
	const point = event && state.value ? pointAt(event) : null;
	hoveredBox.value = point ? (boxAt(point)?.id ?? null) : null;
}

onBeforeUnmount(() => stopDrag?.());
defineExpose({ press, hover, deselect: () => (selectedBox.value = null), isHovering: computed(() => !!hoveredBox.value) });
</script>

<template>
	<svg
		v-if="state"
		:viewBox="`0 0 ${canvasWidth} ${canvasHeight}`"
		class="pointer-events-none absolute inset-0 size-full text-brand"
	>
		<template v-for="(box, i) in outlined" :key="i">
			<polygon
				:points="toPoints(box)"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				vector-effect="non-scaling-stroke"
				:stroke-dasharray="box.id === selectedBox ? undefined : '6 5'"
			>
				<title>{{ labelFor(box.id) }}</title>
			</polygon>
		</template>
		<g
			v-if="mark"
			class="pointer-events-auto cursor-move"
			:transform="`translate(${mark.x} ${mark.y})`"
			@mousedown.prevent.stop="pressMark"
		>
			<title>Drag to move the marker</title>
			<circle r="30" fill="var(--panel)" stroke="currentColor" stroke-width="6" />
			<path d="M0-16V16M-16 0H16" stroke="var(--fg)" stroke-width="5" stroke-linecap="round" />
		</g>
	</svg>
</template>
