import { computed, onScopeDispose, ref, watch } from "vue";
import { useEditor } from "../composables/useEditor";
import { useImageMode } from "../composables/useImageMode";
import { getMainStageSize } from "../renderer/scene-builder";
import { applyClipTemplate, fillInFromClip, removeClipTemplate, updateTemplate } from "./actions";
import { getClipTemplate, resolvePeak } from "./catalog";
import { DEFAULT_BOX_SOURCE } from "./draw-kit";
import { rememberRegions } from "./region-memory";
import type { ClipTemplateState, TemplateBoxId, TemplateBoxState, TemplatePoint, TemplateRegion } from "./types";

export type AreaId = keyof ClipTemplateState["regions"];

// Shared by the preview overlay and the inspector.
const selectedBox = ref<TemplateBoxId | null>(null);
const analysis = ref<"idle" | "running" | "found" | "not-found" | "failed">("idle");

export function useClipTemplate() {
	const { editor, version } = useEditor({
		subscribe: { playback: false, selection: false, timeline: true, media: true, scenes: true, project: true },
	});
	const project = computed(() => {
		void version.value;
		return editor.project.getActiveOrNull();
	});
	const state = computed(() => project.value?.settings.clipTemplate ?? null);
	const template = computed(() => getClipTemplate(state.value?.id));
	const duration = computed(() => {
		void version.value;
		return editor.timeline.getTotalDuration();
	});
	const stage = computed(() => {
		void version.value;
		return getMainStageSize(editor.timeline.getTracks(), editor.media.getAssets());
	});
	const captionRefs = computed(() => {
		void version.value;
		return editor.timeline
			.getTracks()
			.filter((track) => track.type === "caption")
			.flatMap((track) => track.elements.map((element) => ({ trackId: track.id, elementId: element.id })));
	});
	const peak = computed(() => resolvePeak(state.value?.peak ?? null, duration.value));

	const sourceOf = (id: TemplateBoxId) => state.value?.boxes[id]?.source ?? DEFAULT_BOX_SOURCE[id];

	function updateBox(id: TemplateBoxId, patch: TemplateBoxState, mergeKey?: string) {
		if (!state.value) return;
		const boxes = { ...state.value.boxes, [id]: { ...state.value.boxes[id], ...patch } };
		updateTemplate(editor, { boxes }, mergeKey);
	}

	function resetBox(id: TemplateBoxId) {
		if (!state.value) return;
		const boxes = { ...state.value.boxes };
		delete boxes[id];
		updateTemplate(editor, { boxes });
	}

	function swapBoxes(a: TemplateBoxId, b: TemplateBoxId) {
		if (!state.value) return;
		updateTemplate(editor, {
			boxes: { ...state.value.boxes, [a]: { source: sourceOf(b) }, [b]: { source: sourceOf(a) } },
		});
	}

	function setText(id: string, value: string) {
		if (state.value) updateTemplate(editor, { texts: { ...state.value.texts, [id]: value } }, `text:${id}`);
	}

	function setPeak(value: number) {
		updateTemplate(editor, { peak: Math.min(duration.value, Math.max(0, value)) }, "peak");
	}

	/** Null means the whole frame. */
	function setArea(id: AreaId, region: TemplateRegion | null) {
		if (!state.value) return;
		const regions = { ...state.value.regions, [id]: region };
		updateTemplate(editor, { regions });
		if (id === "facecam" && region) analysis.value = "found";
		void rememberRegions(project.value?.settings.sourceProjectId, regions);
	}

	return {
		editor,
		state,
		template,
		duration,
		stage,
		captionRefs,
		peak,
		selectedBox,
		analysis,
		sourceOf,
		updateBox,
		resetBox,
		swapBoxes,
		setText,
		setPeak,
		setArea,
		setMark: (mark: TemplatePoint, mergeKey?: string) => updateTemplate(editor, { mark }, mergeKey),
		apply: (id: string) => applyClipTemplate(editor, id),
		remove: () => removeClipTemplate(editor),
	};
}

/** Looks at the clip once a template is in place. Mount in one component per editor. */
export function useTemplateAnalysis() {
	const { editor, state } = useClipTemplate();
	const { isImageMode } = useImageMode();
	let controller: AbortController | null = null;

	async function run() {
		controller?.abort();
		const current = (controller = new AbortController());
		analysis.value = "running";
		try {
			const { facecamFound } = await fillInFromClip(editor, current.signal);
			if (!current.signal.aborted) analysis.value = facecamFound ? "found" : "not-found";
		} catch (error) {
			if (current.signal.aborted) return;
			console.warn("[ClipTemplate] Could not analyse the clip:", error);
			analysis.value = "failed";
		}
	}

	watch(
		() => !!state.value && !isImageMode.value,
		(active) => {
			if (active) {
				if (state.value?.regions.facecam) analysis.value = "found";
				else void run();
				return;
			}
			controller?.abort();
			analysis.value = "idle";
			selectedBox.value = null;
		},
		{ immediate: true },
	);
	watch(
		() => state.value?.id,
		() => {
			selectedBox.value = null;
		},
	);
	onScopeDispose(() => {
		controller?.abort();
		analysis.value = "idle";
		selectedBox.value = null;
	});
}
