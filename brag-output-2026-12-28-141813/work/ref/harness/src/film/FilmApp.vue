<template>
  <!-- App chrome mirrors App.vue + TitleBar.vue + DashboardLayout.vue + DashboardSidebar.vue
       (markup and class lists copied; real AppBrand, SidebarNavigationItem, Avatar). -->
  <div class="film-root">
    <div
      class="titlebar fixed inset-x-0 top-0 z-[99999] flex h-[var(--titlebar-height)] select-none items-center bg-canvas text-fg-muted"
    >
      <div class="no-drag relative z-10 flex h-full items-center gap-1 pl-2">
        <button class="chrome-btn" title="Hide sidebar"><PanelLeftClose :size="15" /></button>
      </div>
      <div class="absolute inset-0 flex items-center justify-center">
        <AppBrand class="pointer-events-none opacity-80" />
      </div>
      <div class="no-drag relative z-10 ml-auto flex h-full items-center">
        <button class="chrome-btn mr-1" title="Keyboard shortcuts"><KeyboardIcon :size="15" /></button>
        <div class="mx-1 h-4 w-px bg-line"></div>
        <button class="window-btn"><Minus :size="14" /></button>
        <button class="window-btn"><Square :size="12" /></button>
        <button class="window-btn"><X :size="15" /></button>
      </div>
    </div>

    <div v-if="isSession" class="main-content editor-content">
      <StudioRecordingSession />
    </div>
    <div v-else class="app-body">
      <div class="dashboard flex h-full min-h-0 bg-canvas">
        <aside class="sidebar relative flex h-full shrink-0 flex-col bg-canvas w-[var(--sidebar-width)]">
          <nav class="min-h-0 flex-1 overflow-hidden" aria-label="Main">
            <div class="flex flex-col gap-3 pb-3 pt-1 px-2.5">
              <div v-for="group in groups" :key="group.key" class="flex flex-col">
                <div v-if="group.label" class="px-2.5 pb-1 pt-1 text-2xs font-medium text-fg-subtle">{{ group.label }}</div>
                <ul class="m-0 flex list-none flex-col gap-px p-0">
                  <li v-for="item in group.items" :key="item.path" :data-nav="item.path">
                    <SidebarNavigationItem
                      :name="item.name"
                      :href="item.path"
                      :icon="item.icon"
                      :active="item.path === '/studio/record'"
                      :count="0"
                      @click.prevent
                    />
                  </li>
                </ul>
              </div>
            </div>
          </nav>
          <div class="shrink-0 p-2">
            <div class="sidebar-account flex w-full items-center rounded-lg text-left gap-2.5 px-2 py-1.5">
              <Avatar name="Demo Clipper" size="sm" tone="brand">DC</Avatar>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-xs font-medium text-fg">Demo Clipper</span>
                <span class="block truncate text-2xs text-fg-subtle">Pro</span>
              </span>
              <ChevronsUpDown class="size-3.5 shrink-0 text-fg-subtle" />
            </div>
          </div>
        </aside>
        <main
          class="dashboard-panel relative mb-[var(--panel-inset)] mr-[var(--panel-inset)] flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line-subtle bg-panel"
        >
          <div class="min-h-0 flex-1">
            <StudioRecord class="h-full" />
          </div>
        </main>
      </div>
    </div>
    <Toast />
    <DialogHost />
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { PanelLeftClose, KeyboardIcon, Minus, Square, X, ChevronsUpDown } from 'lucide-vue-next';
  import AppBrand from '@/components/AppBrand.vue';
  import SidebarNavigationItem from '@/components/SidebarNavigationItem.vue';
  import { Avatar } from '@/components/ui/avatar';
  import Toast from '@/components/Toast.vue';
  import DialogHost from '@/components/DialogHost.vue';
  import StudioRecord from '@/pages/StudioRecord.vue';
  import StudioRecordingSession from '@/pages/StudioRecordingSession.vue';
  import { useRoute } from 'vue-router';
  import { getSortedNavigationGroups } from '@/config/navigation';
  const route = useRoute();
  const isSession = computed(() => route.path === '/studio/record/session');

  // Real navigation config; hide admin/system/nav-hidden entries as DashboardSidebar does for a regular user.
  const groups = computed(() =>
    getSortedNavigationGroups()
      .filter((g) => g.key !== 'system')
      .map((g) => ({
        ...g,
        label: g.key === 'studio' ? '' : g.label,
        items: g.items.filter(
          (i: any) => !i.adminOnly && !i.navHidden && !i.orgOnly && !['Affiliate', 'AI Video Editor', 'AI Image Creator', 'Download Audio', 'Billing'].includes(i.name)
        ),
      }))
      .filter((g) => g.items.length > 0)
  );
</script>

<style>
  html, body, #app { height: 100%; }
  .film-root { height: 100vh; overflow: hidden; }
  .main-content { height: calc(100vh - var(--titlebar-height)); margin-top: var(--titlebar-height); overflow: hidden; background: var(--canvas); }
  .app-body { height: calc(100vh - var(--titlebar-height)); margin-top: var(--titlebar-height); }
  .chrome-btn { display: grid; place-items: center; width: 28px; height: 24px; border-radius: 6px; color: var(--fg-subtle); }
  .window-btn { display: grid; place-items: center; width: 44px; height: 100%; color: var(--fg-muted); }
</style>
