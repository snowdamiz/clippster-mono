<template><div ref="host" /></template>

<script setup lang="ts">
  import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
  import { mountEmailComposer } from '../../../../packages/email-composer/src/composer';

  const props = defineProps<{ modelValue: string; subject: string; preheader: string; audience: string; offerBlock?: string }>();
  const emit = defineEmits<{ 'update:modelValue': [string]; 'update:subject': [string]; 'update:preheader': [string]; valid: [boolean] }>();
  const host = ref<HTMLElement>();
  let composer: ReturnType<typeof mountEmailComposer> | undefined;
  const current = () => ({
    body: props.modelValue,
    subject: props.subject,
    preheader: props.preheader,
    audience: props.audience,
    offerBlock: props.offerBlock,
  });
  onMounted(() => {
    composer = mountEmailComposer(host.value!, current(), (body, valid, metadata) => {
      emit('update:modelValue', body);
      emit('update:subject', metadata.subject);
      emit('update:preheader', metadata.preheader);
      emit('valid', valid);
    });
  });
  watch(
    () => [props.modelValue, props.subject, props.preheader, props.audience, props.offerBlock],
    () => composer?.update(current())
  );
  onBeforeUnmount(() => composer?.destroy());
</script>
