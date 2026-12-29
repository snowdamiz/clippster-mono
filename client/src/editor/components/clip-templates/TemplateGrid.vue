<script setup lang="ts">
/** Searchable grid of quick-edit templates, shared by the picker and the Templates panel. */
import { computed, ref } from "vue";
import { SearchX } from "lucide-vue-next";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { CLIP_TEMPLATES, TEMPLATE_CATEGORIES } from "../../templates/catalog";
import type { TemplateCategory } from "../../templates/types";
import { AssetGrid, AssetTile, OptionChip } from "../panels/shared";
import TemplateThumb from "./TemplateThumb.vue";

withDefaults(defineProps<{ modelValue: string | null; min?: number }>(), { min: 96 });
const emit = defineEmits<{ "update:modelValue": [id: string]; confirm: [id: string] }>();

const categories: { id: TemplateCategory | "all"; label: string }[] = [{ id: "all", label: "All" }, ...TEMPLATE_CATEGORIES];
const category = ref<TemplateCategory | "all">("all");
const search = ref("");
const hovered = ref<string | null>(null);

const shown = computed(() => {
	const query = search.value.trim().toLowerCase();
	return CLIP_TEMPLATES.filter(
		(template) =>
			(category.value === "all" || template.category === category.value) &&
			`${template.name} ${template.description}`.toLowerCase().includes(query),
	);
});
</script>

<template>
	<div class="flex min-h-0 flex-col">
		<div class="flex shrink-0 flex-col gap-2 border-b border-line-subtle px-3 py-2.5">
			<SearchField v-model="search" size="sm" placeholder="Search templates…" />
			<div class="flex flex-wrap gap-0.5" role="group" aria-label="Template category">
				<OptionChip
					v-for="item in categories"
					:key="item.id"
					variant="ghost"
					:active="category === item.id"
					@click="category = item.id"
				>
					{{ item.label }}
				</OptionChip>
			</div>
		</div>
		<div class="min-h-0 flex-1 overflow-y-auto p-3">
			<EmptyState
				v-if="shown.length === 0"
				size="sm"
				:icon="SearchX"
				title="No templates found"
				description="Try a different search term."
			/>
			<AssetGrid v-else :min="min">
				<AssetTile
					v-for="template in shown"
					:key="template.id"
					aspect="9/16"
					:label="template.name"
					:title="template.description"
					:selected="modelValue === template.id"
					@click="emit('update:modelValue', template.id)"
					@dblclick="emit('confirm', template.id)"
					@pointerenter="hovered = template.id"
					@pointerleave="hovered = null"
				>
					<TemplateThumb :template="template" :playing="hovered === template.id" />
				</AssetTile>
			</AssetGrid>
		</div>
	</div>
</template>
