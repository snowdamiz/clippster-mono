<template>
  <Modal
    :open="show"
    :title="isSystemPrompt ? 'View system prompt' : isEditing ? 'Edit prompt' : 'New prompt'"
    :description="
      isSystemPrompt
        ? 'System prompts are read-only and cannot be modified'
        : isEditing
          ? 'Update your AI prompt template'
          : 'Create a new AI prompt template for clip detection'
    "
    :icon="isSystemPrompt ? Lock : isEditing ? Pencil : MessageSquarePlus"
    size="lg"
    :dismissible="!saving"
    :hide-close="saving"
    @close="closeDialog"
  >
    <div class="flex flex-col gap-4">
      <Field label="Name" for="prompt-name" :required="!isSystemPrompt">
        <template #label-end>
          <span v-if="!isSystemPrompt" class="tabular text-2xs text-fg-subtle">{{ formData.name.length }}/100</span>
        </template>
        <Input
          id="prompt-name"
          ref="nameInput"
          v-model="formData.name"
          type="text"
          maxlength="100"
          placeholder="e.g., Viral Shorts Creator"
          class="disabled:cursor-default disabled:opacity-100 disabled:text-fg-muted"
          :readonly="isSystemPrompt"
          :disabled="isSystemPrompt"
        />
      </Field>

      <Field
        label="Content"
        for="prompt-content"
        :required="!isSystemPrompt"
        :hint="
          isSystemPrompt
            ? undefined
            : 'Be specific about the task, include context about video style, and test your prompts iteratively.'
        "
      >
        <Textarea
          id="prompt-content"
          v-model="formData.content"
          rows="10"
          placeholder="Write your AI prompt here... Be specific about the task and desired output."
          class="h-[min(260px,calc(100vh-24rem))] min-h-[140px] resize-y font-mono text-xs leading-5 disabled:cursor-text disabled:opacity-100 disabled:text-fg-muted"
          :readonly="isSystemPrompt"
          :disabled="isSystemPrompt"
        />
      </Field>

      <Field v-if="!isSystemPrompt" label="Start from a template">
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="(template, index) in templates"
            :key="index"
            type="button"
            variant="secondary"
            size="sm"
            @click="loadTemplate(template)"
          >
            <FileText />
            {{ template.name }}
          </Button>
        </div>
      </Field>
    </div>

    <template #footer>
      <Button variant="ghost" :disabled="saving" @click="closeDialog">{{ isSystemPrompt ? 'Close' : 'Cancel' }}</Button>
      <Button v-if="!isSystemPrompt" variant="primary" :disabled="!isValid || saving" :loading="saving" @click="handleSubmit">
        {{ saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create prompt' }}
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
  import { SYSTEM_DETECTION_PROMPTS as templates } from '@clippster/shared-types';
  import { ref, computed, watch, nextTick } from 'vue';
  import { MessageSquarePlus, Pencil, Lock, FileText } from 'lucide-vue-next';
  import { Modal } from '@/components/ui/modal';
  import { Button } from '@/components/ui/button';
  import { Field } from '@/components/ui/field';
  import { Input } from '@/components/ui/input';
  import { Textarea } from '@/components/ui/textarea';
  import { createPrompt, updatePrompt, type Prompt } from '@/services/database';
  import { useToast } from '@/composables/useToast';

  interface Props {
    show: boolean;
    prompt?: Prompt | null;
  }

  const props = defineProps<Props>();
  const emit = defineEmits<{
    (e: 'close'): void;
    (e: 'saved'): void;
  }>();

  const { success, error } = useToast();

  const nameInput = ref<{ $el?: HTMLInputElement } | null>(null);
  const saving = ref(false);
  const formData = ref({
    name: '',
    content: '',
  });

  const isEditing = computed(() => !!props.prompt);

  const isSystemPrompt = computed(() => props.prompt?.user_id === null);

  const isValid = computed(() => {
    return formData.value.name.trim().length > 0 && formData.value.content.trim().length > 0;
  });

  watch(
    () => props.show,
    async (newVal) => {
      if (newVal) {
        if (props.prompt) {
          formData.value = {
            name: props.prompt.name,
            content: props.prompt.content,
          };
        } else {
          formData.value = {
            name: '',
            content: '',
          };
        }
        await nextTick();
        nameInput.value?.$el?.focus?.();
      }
    }
  );

  function closeDialog() {
    if (!saving.value) {
      emit('close');
    }
  }

  function loadTemplate(template: (typeof templates)[number]) {
    formData.value.name = template.name;
    formData.value.content = template.content;
  }

  async function handleSubmit() {
    if (!isValid.value) return;

    saving.value = true;
    try {
      if (isEditing.value && props.prompt) {
        await updatePrompt(props.prompt.id, formData.value.name.trim(), formData.value.content.trim());
        success('Prompt Updated', `"${formData.value.name.trim()}" has been updated successfully`);
      } else {
        await createPrompt(formData.value.name.trim(), formData.value.content.trim());
        success('Prompt Created', `"${formData.value.name.trim()}" has been created successfully`);
      }
      emit('saved');
      emit('close');
    } catch (err: any) {
      console.error('Failed to save prompt:', err);
      error('Save Failed', err.message || 'An error occurred while saving the prompt');
    } finally {
      saving.value = false;
    }
  }
</script>
