<script setup lang="ts">
  /** Shown when a clip is first opened in the editor: pick a look, or go in without one. */
  import { computed, ref, watch } from 'vue';
  import { LayoutTemplate } from 'lucide-vue-next';
  import { Button } from '@/components/ui/button';
  import { Modal } from '@/components/ui/modal';
  import TemplateGrid from '@/editor/components/clip-templates/TemplateGrid.vue';
  import TemplateThumb from '@/editor/components/clip-templates/TemplateThumb.vue';
  import { CLIP_TEMPLATES, getClipTemplate } from '@/editor/templates/catalog';

  const props = defineProps<{ open: boolean; clipTitle: string }>();
  const emit = defineEmits<{
    /** Null means "edit without a template". */
    choose: [templateId: string | null];
    cancel: [];
  }>();

  const LAST_USED_KEY = 'clippster:last-template';
  const selectedId = ref(CLIP_TEMPLATES[0]!.id);
  const selected = computed(() => getClipTemplate(selectedId.value) ?? CLIP_TEMPLATES[0]!);

  watch(
    () => props.open,
    (open) => {
      if (!open) return;
      const last = getClipTemplate(localStorage.getItem(LAST_USED_KEY));
      if (last) selectedId.value = last.id;
    }
  );

  function use(templateId: string) {
    localStorage.setItem(LAST_USED_KEY, templateId);
    emit('choose', templateId);
  }
</script>

<template>
  <Modal
    :open="open"
    title="Pick a template"
    :description="clipTitle"
    :icon="LayoutTemplate"
    size="2xl"
    flush
    class="h-[700px]"
    body-class="mt-3 flex overflow-hidden border-t border-line-subtle"
    @close="emit('cancel')"
  >
    <div class="flex w-[260px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-line-subtle bg-surface p-4">
      <div class="mx-auto w-[196px] shrink-0 overflow-hidden rounded-lg ring-1 ring-line">
        <TemplateThumb :template="selected" playing :width="392" />
      </div>
      <div>
        <p class="text-sm font-semibold text-fg">{{ selected.name }}</p>
        <p class="mt-0.5 text-xs text-fg-muted">{{ selected.description }}</p>
      </div>
      <p class="text-2xs text-fg-subtle">Preview uses a sample clip. You can change everything after.</p>
    </div>
    <TemplateGrid v-model="selectedId" :min="112" class="min-w-0 flex-1" @confirm="use" />
    <template #footer>
      <Button variant="ghost" class="mr-auto" @click="emit('choose', null)">Edit without a template</Button>
      <Button variant="secondary" @click="emit('cancel')">Cancel</Button>
      <Button variant="primary" @click="use(selected.id)">Use {{ selected.name }}</Button>
    </template>
  </Modal>
</template>
