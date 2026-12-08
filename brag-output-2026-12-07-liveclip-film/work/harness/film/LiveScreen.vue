<template>
  <!-- Mirror of pages/LiveClip.vue (template lines 1-260 + RealtimeDetectionDialog usage), with the
       page's composables replaced by fixture state. Child components are the real ones. -->
  <PageLayout title="Live streams" description="Real-time clip detection" :icon="Radio">
    <template #badge>
      <Badge variant="live">
        <span class="size-1.5 animate-pulse rounded-full bg-white" />
        1 live
      </Badge>
    </template>

    <template #toolbar>
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <StreamLinkInput v-model="inputValue" platform="" placeholder="Paste a stream link or mint ID…" class="max-w-[520px] flex-1" />
        <Button variant="primary" :disabled="!inputValue">
          <Plus />
          Track
        </Button>
      </div>
      <span class="tabular hidden shrink-0 text-xs text-fg-subtle min-[880px]:inline">1 channel</span>
    </template>

    <div class="flex flex-1 flex-col gap-6 px-5 py-4">
      <div
        class="grid animate-enter items-start gap-5"
        :class="showActivity ? 'grid-cols-[minmax(0,1fr)_300px] max-[1080px]:grid-cols-1' : 'grid-cols-1'"
      >
        <div class="flex min-w-0 flex-col gap-6">
          <section class="flex flex-col gap-2">
            <SectionHeader :title="platformLabel(MOMENT.platform)" :count="1" :icon="kickIcon" />
            <div class="relative grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
              <StreamerMonitorCard
                :name="MOMENT.streamer"
                :platform="MOMENT.platform"
                :avatar-url="MEDIA.avatar"
                :active="film.detecting"
                data-film="streamer-card"
              >
                <template v-if="film.detecting" #meta>
                  <span class="text-fg-disabled">·</span>
                  <span class="font-medium text-success" title="A DVR buffer is available">DVR</span>
                </template>
                <template #status>
                  <Badge v-if="film.detecting" variant="ai">
                    <span class="size-1.5 animate-pulse rounded-full bg-current" />
                    Detecting
                  </Badge>
                  <Badge v-else variant="live">
                    <span class="size-1.5 animate-pulse rounded-full bg-white" />
                    Live
                    <span class="tabular font-normal normal-case opacity-85">{{ formatViewerCount(MOMENT.viewerCount) }}</span>
                  </Badge>
                </template>
                <template #header-actions>
                  <Button variant="outline" size="xs">
                    <Eye />
                    Watch
                  </Button>
                </template>
                <template #menu>
                  <Button variant="ghost" size="icon-sm" class="-mr-1.5" title="More actions" aria-label="More actions">
                    <MoreHorizontal />
                  </Button>
                </template>
                <template #footer-start>
                  <label class="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-xs text-fg-muted">
                    <Switch :model-value="false" />
                    Auto DVR
                  </label>
                </template>
                <template #footer-end>
                  <template v-if="!film.detecting">
                    <div class="flex items-center">
                      <Button variant="secondary" size="sm" class="rounded-r-none" title="Record the stream in segments">
                        <Video />
                        Rec
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        class="-ml-px rounded-l-none"
                        title="Record and detect clips with AI in real time"
                        data-film="auto-btn"
                        @click="film.showRealtimeDialog = true"
                      >
                        <Sparkles class="text-ai" />
                        Auto
                      </Button>
                    </div>
                  </template>
                  <template v-else>
                    <Button variant="destructive-soft" size="sm">
                      <Square class="fill-current" />
                      Stop
                    </Button>
                  </template>
                </template>
              </StreamerMonitorCard>
            </div>
          </section>
        </div>

        <aside
          v-if="showActivity"
          data-film="activity"
          class="flex max-h-[calc(100vh-13rem)] min-h-[240px] min-w-0 flex-col overflow-hidden rounded-xl border border-line-subtle bg-surface min-[1081px]:sticky min-[1081px]:top-0"
        >
          <SectionHeader title="Real-time activity" :icon="Activity" class="border-b border-line-subtle px-3.5 py-2">
            <Badge variant="live">Live</Badge>
          </SectionHeader>
          <div class="min-h-0 flex-1 overflow-y-auto p-1.5">
            <div
              v-for="log in film.logs"
              :key="log.id"
              :data-film="'log-' + log.id"
              class="flex items-start gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover"
            >
              <img :src="MEDIA.avatar" alt="" class="mt-0.5 size-5 shrink-0 rounded-full object-cover" />
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="truncate text-xs font-medium text-fg">{{ MOMENT.streamer }}</span>
                  <span class="tabular ml-auto shrink-0 text-2xs text-fg-subtle">{{ log.timestamp }}</span>
                </div>
                <p class="mt-0.5 text-xs break-words text-fg-muted">{{ log.message }}</p>
              </div>
              <Loader2 v-if="log.status === 'loading'" class="mt-0.5 size-3.5 shrink-0 animate-spin text-brand" />
              <Check v-else-if="log.status === 'success'" class="mt-0.5 size-3.5 shrink-0 text-success" />
            </div>
          </div>
        </aside>
      </div>
    </div>

    <!-- REAL component, real props as passed by LiveClip.vue (show-sixty-minute-cap=true) -->
    <RealtimeDetectionDialog
      v-model="film.showRealtimeDialog"
      :prompts="prompts"
      :creator-layout-eligible="true"
      :creator-layout-creator-name="MOMENT.streamer"
      :show-sixty-minute-cap="true"
      @confirm="onConfirm"
    />
  </PageLayout>
</template>

<script setup lang="ts">
  import { computed, defineComponent, h, ref } from 'vue';
  import { Radio, Plus, Eye, MoreHorizontal, Video, Sparkles, Square, Activity, Loader2, Check } from 'lucide-vue-next';
  import PageLayout from '@/components/PageLayout.vue';
  import StreamLinkInput from '@/components/streams/StreamLinkInput.vue';
  import StreamerMonitorCard from '@/components/streams/StreamerMonitorCard.vue';
  import RealtimeDetectionDialog from '@/components/RealtimeDetectionDialog.vue';
  import { Badge } from '@/components/ui/badge';
  import { Button } from '@/components/ui/button';
  import { Switch } from '@/components/ui/switch';
  import { SectionHeader } from '@/components/ui/section-header';
  import { PlatformLogo, platformLabel } from '@/components/ui/platform-logo';
  import { film, MOMENT, MEDIA } from './fixtures';

  const inputValue = ref('');
  // Fixture: one saved user prompt alongside the built-in default.
  const prompts = [{ id: 'p_reactions', name: 'Big reactions', content: 'Find moments where the streamer reacts loudly to gameplay.' }];
  const showActivity = computed(() => film.detecting && film.logs.length > 0);
  const kickIcon = defineComponent({
    inheritAttrs: false,
    setup: (_p, { attrs }) => () => h(PlatformLogo, { class: attrs.class as string, platform: 'Kick', size: 'xs' }),
  });
  function formatViewerCount(count: number): string {
    if (count >= 1000) return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return count.toString();
  }
  function onConfirm(data: unknown) {
    (window as any).__realtimeConfirm = data;
  }
</script>
