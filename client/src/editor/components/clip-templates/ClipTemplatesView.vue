<script setup lang="ts">
/** Templates tab of the video editor: click one to lay the whole clip out with it. */
import { onMounted, ref } from "vue";
import { X } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { clipTitleFromProject } from "../../templates/catalog";
import { recallRegions } from "../../templates/region-memory";
import { useClipTemplate } from "../../templates/useClipTemplate";
import { providePreviewClip } from "../../templates/usePreviewClip";
import { isMainTrack } from "../../lib/timeline";
import TemplateGrid from "./TemplateGrid.vue";

const { editor, state, apply, remove } = useClipTemplate();
const { load } = providePreviewClip();

onMounted(() =>
	load(async () => {
		const project = editor.project.getActiveOrNull();
		const first = editor.timeline
			.getTracks()
			.find((track) => isMainTrack(track))
			?.elements.flatMap((element) => (element.type === "video" ? [element] : []))
			.sort((a, b) => a.startTime - b.startTime)[0];
		const asset = first && (await editor.media.ensureAssetHydrated(first.mediaId));
		if (!project || !first || !asset?.url) return null;
		const { regions } = state.value ?? {};
		return {
			url: asset.url,
			start: first.trimStart,
			duration: first.duration,
			title: clipTitleFromProject(project.metadata.name),
			words: editor.transcript.getWords(),
			regions: regions?.facecam ? regions : await recallRegions(project.settings.sourceProjectId),
		};
	}),
);
const applying = ref(false);

async function choose(id: string) {
	if (applying.value || state.value?.id === id) return;
	applying.value = true;
	try {
		await apply(id);
	} finally {
		applying.value = false;
	}
}
</script>

<template>
	<div class="flex h-full flex-col overflow-hidden">
		<TemplateGrid :model-value="state?.id ?? null" class="flex-1" @update:model-value="choose" />
		<div v-if="state" class="shrink-0 border-t border-line-subtle p-3">
			<Button variant="secondary" size="sm" block @click="remove">
				<X />
				Remove template
			</Button>
		</div>
	</div>
</template>
