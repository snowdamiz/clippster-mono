<script setup lang="ts">
/** Templates tab of the video editor: click one to lay the whole clip out with it. */
import { ref } from "vue";
import { X } from "lucide-vue-next";
import { Button } from "@/components/ui/button";
import { useClipTemplate } from "../../templates/useClipTemplate";
import TemplateGrid from "./TemplateGrid.vue";

const { state, apply, remove } = useClipTemplate();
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
