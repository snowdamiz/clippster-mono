<script setup lang="ts">
  /** Quick Edits for one clip: open its AI edit, or lay it out with a template. */
  import { computed, ref, watch } from 'vue';
  import { Loader2, Sparkles, WandSparkles } from 'lucide-vue-next';
  import type { CreatorSkillClipEdit } from '@clippster/shared-types';
  import { Button } from '@/components/ui/button';
  import { IconTile } from '@/components/ui/icon-tile';
  import { Modal } from '@/components/ui/modal';
  import type { QuickEditChoice, QuickEditClip } from '@/composables/useQuickEdit';
  import TemplateGrid from '@/editor/components/clip-templates/TemplateGrid.vue';
  import TemplateThumb from '@/editor/components/clip-templates/TemplateThumb.vue';
  import { CLIP_TEMPLATES, getClipTemplate } from '@/editor/templates/catalog';
  import { providePreviewClip } from '@/editor/templates/usePreviewClip';
  import { resolveClipPreviewSource } from '@/services/clip-preview-source';
  import { getCreatorSkillEdit } from '@/services/database/creator-skill-edits';
  import { getClip } from '@/services/database/clips';
  import { getProject } from '@/services/database/projects';
  import { aiEditStatus } from './aiEditStatus';

  const props = defineProps<{
    clip: QuickEditClip | null;
    /** Leave the AI edit out, for places where it is already open. */
    templatesOnly?: boolean;
  }>();
  const emit = defineEmits<{ choose: [choice: QuickEditChoice] }>();

  const LAST_USED_KEY = 'clippster:last-template';
  const REFRESH_MS = 3000;

  const selectedId = ref(CLIP_TEMPLATES[0]!.id);
  const selected = computed(() => getClipTemplate(selectedId.value) ?? CLIP_TEMPLATES[0]!);

  const { load: loadPreview, clear: clearPreview, usingSample } = providePreviewClip();

  const aiEdit = ref<CreatorSkillClipEdit | null>(null);
  const aiLoaded = ref(false);
  const aiPending = ref(false);
  const aiError = ref('');
  const ai = computed(() => aiEditStatus(aiEdit.value));

  async function refreshAiEdit() {
    const clipId = props.clip?.id;
    if (!clipId) return;
    try {
      const edit = await getCreatorSkillEdit(clipId);
      if (props.clip?.id !== clipId) return;
      aiEdit.value = edit;
      aiLoaded.value = true;
    } catch (error) {
      console.warn('[QuickEdit] Could not load the AI edit:', error);
      if (props.clip?.id === clipId) aiError.value = 'Could not check the AI edit for this clip.';
    }
  }

  watch(
    () => props.clip?.id,
    (clipId, _previous, onCleanup) => {
      clearPreview();
      aiEdit.value = null;
      aiLoaded.value = false;
      aiError.value = '';
      if (!clipId) return;
      const last = getClipTemplate(localStorage.getItem(LAST_USED_KEY));
      if (last) selectedId.value = last.id;
      const { clip } = props;
      void loadPreview((signal) => (clip ? resolveClipPreviewSource(clip, signal) : Promise.resolve(null)));
      if (props.templatesOnly) return;
      void refreshAiEdit();
      const timer = window.setInterval(() => {
        if (ai.value.busy) void refreshAiEdit();
      }, REFRESH_MS);
      onCleanup(() => window.clearInterval(timer));
    }
  );

  const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  async function startAiEdit(edit: CreatorSkillClipEdit) {
    const { confirmCreatorSkillEdits } = await import('@/services/creatorSkillApproval');
    const clip = await getClip(edit.clipId);
    const project = clip?.project_id ? await getProject(clip.project_id) : null;
    await confirmCreatorSkillEdits([edit.detectionSessionId], project?.parent_id, (error) => {
      aiError.value = messageOf(error);
    });
  }

  async function onAiAction() {
    const edit = aiEdit.value;
    if (!edit || aiPending.value) return;
    if (ai.value.action === 'open') {
      emit('choose', { kind: 'ai' });
      return;
    }
    aiPending.value = true;
    aiError.value = '';
    try {
      if (ai.value.action === 'start') {
        await startAiEdit(edit);
      } else {
        const { retryCreatorSkillEdit } = await import('@/services/creator-skill-worker');
        await retryCreatorSkillEdit(edit.clipId);
      }
      await refreshAiEdit();
    } catch (error) {
      aiError.value = messageOf(error);
    } finally {
      aiPending.value = false;
    }
  }

  function applyTemplate(templateId: string) {
    localStorage.setItem(LAST_USED_KEY, templateId);
    emit('choose', { kind: 'template', templateId });
  }
</script>

<template>
  <Modal
    :open="!!clip"
    :title="templatesOnly ? 'Templates' : 'Quick Edits'"
    :description="clip?.title"
    :icon="WandSparkles"
    size="2xl"
    flush
    class="h-[740px]"
    body-class="mt-3 flex flex-col overflow-hidden border-t border-line-subtle"
    @close="emit('choose', null)"
  >
    <section
      v-if="!templatesOnly"
      class="flex shrink-0 items-center gap-3 border-b border-line-subtle px-4 py-3"
      aria-label="AI edit"
    >
      <IconTile :icon="Sparkles" size="md" />
      <div class="min-w-0 flex-1">
        <h3 class="text-sm font-semibold text-fg">AI edit</h3>
        <p v-if="aiError" role="alert" class="text-xs text-danger">{{ aiError }}</p>
        <p v-else class="line-clamp-2 text-xs text-fg-muted">{{ aiLoaded ? ai.note : 'Checking…' }}</p>
      </div>
      <Loader2 v-if="ai.busy" class="size-4 shrink-0 animate-spin text-brand" aria-label="AI is editing" />
      <Button
        v-else-if="ai.action"
        :variant="ai.action === 'open' ? 'primary' : 'secondary'"
        size="sm"
        :loading="aiPending"
        @click="onAiAction"
      >
        {{ { open: 'Open AI edit', start: 'Start AI edit', retry: 'Retry AI edit' }[ai.action] }}
      </Button>
    </section>

    <section class="flex min-h-0 flex-1 overflow-hidden" aria-label="Templates">
      <div class="flex w-[240px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-line-subtle bg-surface p-4">
        <h3 class="text-sm font-semibold text-fg">Templates</h3>
        <div class="mx-auto w-[176px] shrink-0 overflow-hidden rounded-lg ring-1 ring-line">
          <TemplateThumb :template="selected" playing :width="352" />
        </div>
        <div>
          <p class="text-sm font-medium text-fg">{{ selected.name }}</p>
          <p class="mt-0.5 text-xs text-fg-muted">{{ selected.description }}</p>
        </div>
        <p class="text-2xs text-fg-subtle">
          {{ usingSample ? "This clip's video isn't on this computer, so this is a sample." : 'Shows the start of your clip.' }}
          You can change everything after.
        </p>
      </div>
      <TemplateGrid v-model="selectedId" :min="112" class="min-w-0 flex-1" @confirm="applyTemplate" />
    </section>

    <template #footer>
      <Button variant="secondary" @click="emit('choose', null)">Cancel</Button>
      <Button variant="primary" @click="applyTemplate(selected.id)">Use {{ selected.name }}</Button>
    </template>
  </Modal>
</template>
