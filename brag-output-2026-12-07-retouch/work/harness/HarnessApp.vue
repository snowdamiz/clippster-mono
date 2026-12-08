<template>
  <!-- Mirrors the shell in src/App.vue: TitleBar + main-content + Toast + DialogHost + router-view -->
  <div class="app-container">
    <TitleBar :dark-mode="true" platform-override="windows" />
    <div class="main-content" :class="{ 'editor-content': isEditorPage }">
      <Toast />
      <DialogHost />
      <router-view />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { useRoute } from 'vue-router';
  import Toast from '@/components/Toast.vue';
  import DialogHost from '@/components/DialogHost.vue';
  import TitleBar from '@/components/TitleBar.vue';
  const route = useRoute();
  const isEditorPage = computed(() => !!route.meta.noLayout);
</script>

<style>
  .app-container { width: 100%; height: 100vh; overflow: hidden; background-color: var(--canvas); }
  .main-content {
    width: 100%; max-width: 100%;
    height: calc(100vh - var(--titlebar-height));
    margin-top: var(--titlebar-height);
    overflow-y: auto; overflow-x: hidden;
  }
  .main-content.editor-content { overflow: hidden; }
</style>
