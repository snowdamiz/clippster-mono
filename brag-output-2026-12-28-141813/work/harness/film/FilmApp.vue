<template>
  <!-- Shell mirrors App.vue + TitleBar.vue + DashboardLayout.vue (class lists copied); pages are the unmodified routes. -->
  <div class="film-root">
    <div class="titlebar fixed inset-x-0 top-0 z-[90] flex h-[var(--titlebar-height)] select-none items-center bg-canvas text-fg-muted">
      <div class="relative z-10 flex h-full items-center gap-1 pl-2"><button class="chrome-btn"><PanelLeftClose :size="15" /></button></div>
      <div class="absolute inset-0 flex items-center justify-center"><AppBrand class="opacity-80" /></div>
      <div class="relative z-10 ml-auto flex h-full items-center">
        <button class="window-btn"><Minus :size="14" /></button><button class="window-btn"><Square :size="12" /></button><button class="window-btn"><X :size="15" /></button>
      </div>
    </div>
    <div v-if="route.meta.noLayout" class="main-content"><RouterView /></div>
    <div v-else class="app-body"><div class="flex h-full min-h-0 bg-canvas">
      <aside class="sidebar relative flex h-full shrink-0 flex-col bg-canvas w-[var(--sidebar-width)]">
        <nav class="min-h-0 flex-1 overflow-hidden"><div class="flex flex-col gap-3 pb-3 pt-1 px-2.5">
          <div v-for="g in groups" :key="g.key" class="flex flex-col">
            <div v-if="g.label" class="px-2.5 pb-1 pt-1 text-2xs font-medium text-fg-subtle">{{ g.label }}</div>
            <ul class="m-0 flex list-none flex-col gap-px p-0"><li v-for="i in g.items" :key="i.path" :data-nav="i.path">
              <SidebarNavigationItem :name="i.name" :href="i.path" :icon="i.icon as any" :active="i.path === '/overlay-creator'" :count="0" @click.prevent /></li></ul>
          </div></div></nav>
        <div class="shrink-0 p-2"><div class="flex w-full items-center rounded-lg text-left gap-2.5 px-2 py-1.5">
          <Avatar name="NOVA" size="sm" tone="brand">N</Avatar>
          <span class="min-w-0 flex-1"><span class="block truncate text-xs font-medium text-fg">NOVA</span><span class="block truncate text-2xs text-fg-subtle">Creator</span></span>
          <ChevronsUpDown class="size-3.5 shrink-0 text-fg-subtle" /></div></div>
      </aside>
      <main class="relative mb-[var(--panel-inset)] mr-[var(--panel-inset)] flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line-subtle bg-panel">
        <div class="min-h-0 flex-1"><RouterView class="h-full" /></div></main>
    </div></div>
    <Toast /><DialogHost />
  </div>
</template>
<script setup lang="ts">
  import { computed } from 'vue';
  import { useRoute, RouterView } from 'vue-router';
  import { PanelLeftClose, Minus, Square, X, ChevronsUpDown } from 'lucide-vue-next';
  import AppBrand from '@/components/AppBrand.vue';
  import SidebarNavigationItem from '@/components/SidebarNavigationItem.vue';
  import { Avatar } from '@/components/ui/avatar';
  import Toast from '@/components/Toast.vue';
  import DialogHost from '@/components/DialogHost.vue';
  import { getSortedNavigationGroups } from '@/config/navigation';
  const route = useRoute();
  const groups = computed(() => getSortedNavigationGroups().filter((g) => g.key !== 'system')
    .map((g) => ({ ...g, label: g.key === 'studio' ? '' : g.label, items: g.items.filter((i: any) => !i.adminOnly && !i.navHidden && !i.orgOnly && !['Affiliate', 'Billing', 'Download Audio'].includes(i.name)) }))
    .filter((g) => g.items.length));
</script>
<style>
  .film-root { height: 100vh; overflow: hidden; }
  .main-content { height: calc(100vh - var(--titlebar-height)); margin-top: var(--titlebar-height); overflow: hidden; background: var(--canvas); }
  .app-body { height: calc(100vh - var(--titlebar-height)); margin-top: var(--titlebar-height); }
  .chrome-btn { display: grid; place-items: center; width: 28px; height: 24px; color: var(--fg-subtle); }
  .window-btn { display: grid; place-items: center; width: 44px; height: 100%; color: var(--fg-muted); }
</style>
