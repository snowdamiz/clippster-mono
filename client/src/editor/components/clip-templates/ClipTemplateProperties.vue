<script setup lang="ts">
/** Inspector for the clip's template: what each box shows, the words, captions and the big moment. */
import { computed, inject, ref } from "vue";
import { ArrowUpDown, Captions, Loader2, RotateCcw, ScanFace, SquareDashedMousePointer, Type, Zap } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ToolbarButton from "../chrome/ToolbarButton.vue";
import { InspectorField, InspectorSection, OptionChip, SliderField } from "../panels/shared";
import { useElementSelection } from "../../composables/timeline/element/useElementSelection";
import { regionFor } from "../../templates/draw-kit";
import type { TemplateBoxId, TemplateSourceId } from "../../templates/types";
import { useClipTemplate, type AreaId } from "../../templates/useClipTemplate";
import TemplateAreaPicker from "./TemplateAreaPicker.vue";
import TemplateThumb from "./TemplateThumb.vue";

const { editor, state, template, duration, captionRefs, peak, selectedBox, analysis, sourceOf, updateBox, resetBox, swapBoxes, setText, setPeak, setArea } =
	useClipTemplate();
const { setElementSelection } = useElementSelection();
const openEditorTab = inject<(tab: string) => void>("openEditorTab", () => {});

const SOURCES: { value: TemplateSourceId; label: string }[] = [
	{ value: "facecam", label: "Facecam" },
	{ value: "gameplay", label: "Gameplay" },
	{ value: "full", label: "Full video" },
];
const AREAS: { id: AreaId; label: string }[] = [
	{ id: "facecam", label: "Facecam" },
	{ id: "gameplay", label: "Gameplay" },
];
const area = ref<AreaId>("facecam");

const canSwap = computed(() => ["cam", "game"].every((id) => template.value?.boxes.some((box) => box.id === id)));
const areaNote = computed(() => {
	if (area.value === "gameplay") {
		return state.value?.regions.gameplay
			? "Used wherever a box shows gameplay."
			: "Everything beside the facecam. Drag to choose a different part.";
	}
	switch (analysis.value) {
		case "running":
			return "Looking for the facecam…";
		case "not-found":
			return "No facecam found, so the whole frame is used. Drag the box over it if there is one.";
		case "failed":
			return "Couldn't look for the facecam. Drag the box over it.";
		default:
			return "Drag to move, pull the corner to resize. Kept for this creator's next clips.";
	}
});

const labelFor = (source: TemplateSourceId) => SOURCES.find((item) => item.value === source)?.label;
const toggleBox = (id: TemplateBoxId) => (selectedBox.value = selectedBox.value === id ? null : id);
const seconds = (value: number) => `${value.toFixed(1)}s`;

function usePlayhead() {
	setPeak(editor.playback.getCurrentTime());
}
function playMoment() {
	editor.playback.seek({ time: Math.max(0, peak.value - 1) });
	editor.playback.play();
}
</script>

<template>
	<div v-if="state && template" class="h-full overflow-y-auto overflow-x-hidden">
		<InspectorSection>
			<div class="flex items-center gap-3">
				<div class="h-16 w-9 shrink-0 overflow-hidden rounded-md">
					<TemplateThumb :template="template" :width="72" />
				</div>
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-medium text-fg">{{ template.name }}</p>
					<p class="line-clamp-2 text-2xs text-fg-subtle">{{ template.description }}</p>
				</div>
				<Button variant="secondary" size="sm" @click="openEditorTab('templates')">Change</Button>
			</div>
		</InspectorSection>

		<InspectorSection title="Video boxes" :icon="SquareDashedMousePointer">
			<template v-if="canSwap" #actions>
				<Button variant="ghost" size="xs" @click="swapBoxes('cam', 'game')"><ArrowUpDown /> Swap</Button>
			</template>
			<div
				v-for="box in template.boxes"
				:key="box.id"
				class="rounded-lg border transition-colors"
				:class="selectedBox === box.id ? 'border-brand-line bg-brand-soft' : 'border-line-subtle bg-surface hover:border-line-strong'"
			>
				<button
					type="button"
					class="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left"
					:aria-expanded="selectedBox === box.id"
					@click="toggleBox(box.id)"
				>
					<span class="truncate text-xs font-medium text-fg">{{ box.label }}</span>
					<span class="shrink-0 text-2xs text-fg-muted">{{ labelFor(sourceOf(box.id)) }}</span>
				</button>
				<div v-if="selectedBox === box.id" class="space-y-2.5 px-2.5 pb-2.5">
					<div class="flex gap-1" role="group" :aria-label="`What ${box.label} shows`">
						<OptionChip
							v-for="source in SOURCES"
							:key="source.value"
							:active="sourceOf(box.id) === source.value"
							class="flex-1"
							@click="updateBox(box.id, { source: source.value, panX: 0, panY: 0 })"
						>
							{{ source.label }}
						</OptionChip>
					</div>
					<SliderField
						inline
						label="Zoom"
						:model-value="Math.round((state.boxes[box.id]?.zoom ?? 1) * 100)"
						:min="100"
						:max="400"
						:step="5"
						:readout="`${Math.round((state.boxes[box.id]?.zoom ?? 1) * 100)}%`"
						@slide="(value) => updateBox(box.id, { zoom: value / 100 }, `zoom:${box.id}`)"
					/>
					<div class="flex items-center justify-between">
						<span class="text-2xs text-fg-subtle">Drag it in the preview to reposition</span>
						<ToolbarButton label="Reset this box" @click="resetBox(box.id)"><RotateCcw /></ToolbarButton>
					</div>
				</div>
			</div>
		</InspectorSection>

		<InspectorSection v-if="template.texts.length > 0" title="Words" :icon="Type">
			<InspectorField v-for="text in template.texts" :key="text.id" :label="text.label" :for="`template-text-${text.id}`">
				<component
					:is="text.multiline ? Textarea : Input"
					:id="`template-text-${text.id}`"
					:model-value="state.texts[text.id] ?? ''"
					:placeholder="text.placeholder"
					:rows="text.multiline ? 2 : undefined"
					class="text-xs"
					@update:model-value="(value: string | number) => setText(text.id, String(value))"
				/>
			</InspectorField>
		</InspectorSection>

		<InspectorSection title="Captions" :icon="Captions">
			<template v-if="captionRefs.length > 0">
				<Button variant="secondary" size="sm" block @click="setElementSelection({ elements: captionRefs })">Edit caption style</Button>
				<p class="text-2xs text-fg-subtle">Your changes stay when you switch templates.</p>
			</template>
			<template v-else>
				<Button variant="secondary" size="sm" block @click="openEditorTab('captions')">Add captions</Button>
				<p class="text-2xs text-fg-subtle">This clip has no transcript yet, so there was nothing to caption.</p>
			</template>
		</InspectorSection>

		<InspectorSection v-if="template.usesPeak" title="Big moment" :icon="Zap">
			<SliderField
				inline
				label="Happens at"
				:model-value="peak"
				:min="0"
				:max="Math.max(0.1, duration)"
				:step="0.1"
				:readout="seconds(peak)"
				@slide="setPeak"
			/>
			<div class="flex items-center justify-between gap-2">
				<Button variant="ghost" size="xs" @click="usePlayhead">Use playhead</Button>
				<Button variant="ghost" size="xs" @click="playMoment">Play it</Button>
			</div>
			<p class="text-2xs text-fg-subtle">Starts at the loudest reaction in the clip.</p>
		</InspectorSection>

		<InspectorSection title="Where things are" :icon="ScanFace" flush>
			<template #actions>
				<Button v-if="state.regions[area]" variant="ghost" size="xs" @click="setArea(area, null)">Reset</Button>
			</template>
			<div class="flex gap-1" role="group" aria-label="Part of the video">
				<OptionChip v-for="item in AREAS" :key="item.id" :active="area === item.id" class="flex-1" @click="area = item.id">
					{{ item.label }}
				</OptionChip>
			</div>
			<TemplateAreaPicker
				:region="state.regions[area] ?? (area === 'gameplay' && state.regions.facecam ? regionFor(state, 'gameplay') : null)"
				:label="AREAS.find((item) => item.id === area)!.label"
				@change="(region) => setArea(area, region)"
			/>
			<p class="flex items-start gap-1.5 text-2xs text-fg-subtle">
				<Loader2 v-if="area === 'facecam' && analysis === 'running'" class="size-3 shrink-0 animate-spin" />
				{{ areaNote }}
			</p>
		</InspectorSection>
	</div>
</template>
