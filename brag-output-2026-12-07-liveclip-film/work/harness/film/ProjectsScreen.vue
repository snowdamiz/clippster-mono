<template>
  <!-- Mirror of ProjectLibraryView.vue (header/toolbar/grid) and the folder dialog in pages/Projects.vue
       (template lines 51-340). Real children: PageLayout, LibraryProjectCard, Modal, SegmentedControl,
       ClipsTabView (fixture view-model), ClipBuildSettingsView (fixture view-model + the real
       useClipBuildNavigation composable) and the real ManualPOIEditor. -->
  <PageLayout title="Video library" description="Manage and organize your video projects" :show-header="true" :icon="Folder">
    <template #actions>
      <Button variant="primary"><Plus />New project</Button>
    </template>
    <template #toolbar>
      <SearchPaletteTrigger placeholder="Search projects…" query="" size="sm" class="w-full max-w-[260px] flex-1" />
      <div class="ml-auto flex shrink-0 items-center gap-2">
        <SegmentedControl :model-value="'all'" :options="statusFilterOptions" size="sm" />
        <SegmentedControl :model-value="'folders'" :options="viewModeOptions" size="sm" />
      </div>
    </template>

    <div class="flex flex-1 flex-col gap-6 px-5 py-4">
      <div class="flex animate-enter flex-col gap-6">
        <section class="@container flex flex-col gap-2.5">
          <SectionHeader title="Today" :count="1" />
          <div class="card-grid">
            <LibraryProjectCard :name="MOMENT.projectName" :thumbnail="MEDIA.sourceThumb" data-film="project-card" @open="openFolder">
              <template #badges>
                <MediaChip class="tabular pointer-events-none absolute bottom-2 right-2 z-10">0:24</MediaChip>
              </template>
              <template #meta>
                <PlatformLogo platform="Kick" size="xs" />
                <span class="truncate">2 min ago</span>
                <span class="size-[3px] shrink-0 rounded-full bg-fg-subtle" />
                <span class="tabular shrink-0">1 clips</span>
              </template>
            </LibraryProjectCard>
          </div>
        </section>
      </div>
    </div>

    <Modal
      :open="film.showFolder"
      :title="MOMENT.projectName"
      :icon="FolderOpen"
      :size="film.folderTab === 'clips' ? '2xl' : 'xl'"
      flush
      :class="film.folderTab === 'clips' ? 'h-[min(720px,calc(100vh-3rem))]' : undefined"
      footer-class="block border-t-0 bg-transparent p-0"
      @close="film.showFolder = false"
    >
      <div class="flex flex-col" :class="film.folderTab === 'clips' && 'h-full min-h-0'">
        <div class="sticky top-0 z-10 flex min-h-12 shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line-subtle bg-surface-raised px-5 py-2">
          <SegmentedControl
            :model-value="film.folderTab"
            :options="folderTabOptions"
            size="sm"
            data-film="folder-tabs"
            @update:model-value="(v: any) => (film.folderTab = v)"
          />
          <p class="min-w-0 flex-1 basis-[260px] text-xs text-fg-muted">
            {{
              film.folderTab === 'segments'
                ? 'Open a segment to edit subtitles, positioning, framing, timing and clip details.'
                : 'Preview, build and publish detected clips. To edit subtitles or positioning, open the segment from Segments.'
            }}
          </p>
        </div>

        <div v-if="film.folderTab === 'segments'" class="grid animate-enter gap-3 p-5 grid-cols-1">
          <LibraryProjectCard :name="MOMENT.projectName" :thumbnail="MEDIA.sourceThumb">
            <template #badges>
              <div class="pointer-events-none absolute bottom-2 left-2 z-10 flex gap-1">
                <MediaChip><FileText class="text-success" />Transcribed</MediaChip>
              </div>
              <MediaChip class="tabular pointer-events-none absolute bottom-2 right-2 z-10">0:24</MediaChip>
            </template>
            <template #meta>
              <span class="truncate">Auto-detected clips from Kick livestream {{ MOMENT.streamer }}</span>
              <span class="size-[3px] shrink-0 rounded-full bg-fg-subtle" />
              <span class="shrink-0">2 min ago</span>
            </template>
          </LibraryProjectCard>
        </div>

        <div v-else class="flex min-h-0 flex-1 animate-enter">
          <div class="w-[44%] min-w-[300px] max-w-[480px] shrink-0 overflow-y-auto border-r border-line-subtle px-4 pb-4">
            <div class="animate-fade-in pb-4" data-film="clips-list">
              <ClipsTabView :model="clipsModel" />
            </div>
          </div>
          <div class="flex min-w-0 flex-1 flex-col overflow-y-auto p-4">
            <div class="mb-3 min-w-0">
              <h3 class="truncate text-sm font-semibold text-fg">{{ MOMENT.title }}</h3>
              <p class="truncate text-xs text-fg-muted">{{ MOMENT.projectName }}</p>
            </div>
            <div class="group/player relative aspect-video w-full overflow-hidden rounded-lg bg-black" data-film="inline-player">
              <video ref="inlineVideo" class="size-full object-contain" :src="MEDIA.sourceVideo" muted playsinline preload="auto"></video>
            </div>
          </div>
        </div>
      </div>
    </Modal>

    <ClipBuildSettingsView :model="buildModel">
      <template #ManualPOIEditor>
        <ManualPOIEditor
          v-model="film.showPOI"
          :initial-config="FRAMING_9x16 as any"
          target-aspect-ratio="9:16"
          source-aspect-ratio="16:9"
          :thumbnail-url="MEDIA.sourceThumb"
          :video-path="'C:\\clips\\1v3_Clutch_on_2_HP.mp4'"
          :clip-start-time="0"
          :clip-end-time="MOMENT.duration"
          :subtitle-settings="subtitleSettings"
          :subtitle-position-override="{ x: 50, y: 58, width: 90 }"
          :transcript-words="TRANSCRIPT_WORDS"
          :transcript-segments="transcriptSegments"
          :clip-id="MOMENT.clipId"
          :project-id="null"
          @confirm="onPOIConfirm"
        />
      </template>
    </ClipBuildSettingsView>
  </PageLayout>
</template>

<script setup lang="ts">
  import { computed, reactive, ref, watch, markRaw } from 'vue';
  import { Folder, FolderOpen, Plus, Video, FileText } from 'lucide-vue-next';
  import PageLayout from '@/components/PageLayout.vue';
  import LibraryProjectCard from '@/components/LibraryProjectCard.vue';
  import SearchPaletteTrigger from '@/components/SearchPaletteTrigger.vue';
  import ClipsTabView from '@/components/ClipsTabView.vue';
  import ClipBuildSettingsView from '@/components/ClipBuildSettingsView.vue';
  import ManualPOIEditor from '@/components/poi/ManualPOIEditor.vue';
  import { Button } from '@/components/ui/button';
  import { Modal } from '@/components/ui/modal';
  import { SectionHeader } from '@/components/ui/section-header';
  import { SegmentedControl } from '@/components/ui/segmented-control';
  import { PlatformLogo } from '@/components/ui/platform-logo';
  import { MediaChip } from '@/components/ui/media-tile';
  import { useClipBuildNavigation } from '@/composables/useClipBuildNavigation';
  import { createDefaultSubtitleSettings } from '@clippster/shared-types';
  import { projectLibraryPresentation } from '@/lib/sharedViewPresentation';
  import { film, MOMENT, MEDIA, FRAMING_9x16, TRANSCRIPT_WORDS } from './fixtures';

  const { statusFilterOptions, viewModeOptions } = projectLibraryPresentation(reactive({ searchQuery: '', statusFilter: 'all' }));
  const folderTabOptions = computed(() => [
    { value: 'segments', label: 'Segments', icon: markRaw(FolderOpen), count: 1 },
    { value: 'clips', label: 'Clips', icon: markRaw(Video), count: 1 },
  ]);
  function openFolder() {
    film.showFolder = true;
  }

  // Creator-layout subtitle defaults: the repo's createDefaultSubtitleSettings()
  // (Montserrat 800, white, 4px black outline, karaoke highlight #FFFF00).
  const subtitleSettings = { ...createDefaultSubtitleSettings(), positionPercentage: 58 } as any;
  const transcriptSegments = [{ text: TRANSCRIPT_WORDS.map((w) => w.word).join(' '), start: 0, end: MOMENT.duration, words: TRANSCRIPT_WORDS }];

  // ── Clip row (ClipsTabView view-model). Field names follow ClipWithVersion. ──
  const clip = computed(() => ({
    id: MOMENT.clipId,
    name: MOMENT.title,
    project_id: MOMENT.projectId,
    current_version_name: MOMENT.title,
    current_version_start_time: MOMENT.startTime,
    current_version_end_time: MOMENT.endTime,
    current_version_virality_score: MOMENT.viralityScore,
    current_version_detection_reason: MOMENT.detectionReason,
    build_status: film.clipBuilding ? 'building' : film.clipBuilt ? 'completed' : 'pending',
    built_file_path: film.clipBuilt ? MOMENT.buildFile : null,
    run_number: 1,
    session_run_color: '#10B981',
    session_prompt: '',
  }));
  const clipsModel = reactive({
    props: computed(() => ({ playingClipId: MOMENT.clipId })),
    hideHeader: true,
    clips: computed(() => [clip.value]),
    vodPresetConfig: null,
    isGenerating: false,
    generationStage: '',
    generationProgress: 0,
    generationError: '',
    clipSections: computed(() =>
      film.clipBuilt
        ? [{ title: 'Completed', clips: [clip.value] }, { title: 'Found Clips', clips: [] }]
        : [{ title: 'Found Clips', clips: [clip.value] }]
    ),
    clipIndexMap: computed(() => new Map([[MOMENT.clipId, 0]])),
    hoveredTimelineClipId: null,
    hoveredClipId: null,
    allowEditor: true,
    showAdjustClipButton: true,
    completedDownloadAllFileCount: 0,
    isDownloadingAll: false,
    isAIAllowed: true,
    clipDetectionDisabled: false,
    thumbnailStore: { isLoading: () => false },
    inEditorStore: { isInEditor: () => false },
    stageTitle: '',
    stageDescription: '',
    getLoadingMessage: () => '',
    setClipRef: () => {},
    onClipClick: () => {},
    getClipThumbnail: () => MEDIA.sourceThumb,
    formatDuration: (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
    formatTime: (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
    getClipDuration: () => MOMENT.endTime - MOMENT.startTime,
    hasCompletedBuilds: () => film.clipBuilt,
    getDownloadableFilesCount: () => (film.clipBuilt ? 1 : 0),
    getDownloadableFiles: () => [],
    formatBuildDate: () => '',
    getPromptDisplayName: () => MOMENT.promptLabel,
    getConfidenceColorClass: () => '',
    onSaveFile: () => {},
    onSaveBuiltClip: () => {},
    onEditClip: () => {},
    onAdjustClip: () => {},
    onPlayClip: () => {},
    onBuildClip: () => openBuild(),
    onPublishNow: () => {},
    handleCancelBuild: () => {},
    onClearFromInEditor: () => {},
    onDeleteClip: () => {},
    onDownloadAllBuiltClips: () => {},
    handleDetectClips: () => {},
    handleAddClip: () => {},
    handleCancelDetection: () => {},
  });

  // ── Export configuration (ClipBuildSettingsView view-model) ──
  const selectedRatios = ref<string[]>(['16:9']);
  const configured = ref(false);
  const hasPortraitRatio = computed(() => selectedRatios.value.some((r) => r !== '16:9'));
  const nav = useClipBuildNavigation(selectedRatios, () => hasPortraitRatio.value, () => configured.value);
  watch(nav.currentStep, (s) => (film.buildStep = s));
  watch(() => film.buildStep, (s) => (nav.currentStep.value = s));
  const buildModel = reactive({
    modelValue: computed(() => film.showBuildDialog),
    showManualPOIEditor: computed(() => film.showPOI),
    showSubtitleAdjustmentDialog: false,
    clip: computed(() => clip.value),
    clipDuration: MOMENT.duration,
    formatDuration: (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
    close: () => (film.showBuildDialog = false),
    ...nav,
    selectedRatios,
    toggleRatio: (r: string) => {
      selectedRatios.value = selectedRatios.value.includes(r)
        ? selectedRatios.value.filter((x) => x !== r)
        : [...selectedRatios.value, r];
      film.selectedRatios = [...selectedRatios.value];
    },
    hasPortraitRatio,
    framingMode: 'manual',
    autoFramingAvailable: true,
    framingPreviewBusy: false,
    framingPreviewError: '',
    selectedPortraitRatios: computed(() => selectedRatios.value.filter((r) => r !== '16:9')),
    openPOIEditorForRatio: () => (film.showPOI = true),
    isRatioConfigured: (r: string) => r === '9:16' && configured.value,
    getConfigForRatio: () => FRAMING_9x16,
    loadingVideoFrame: false,
    quality: 'high',
    frameRate: 30,
    outputFormat: 'mp4',
    showPersonalBrandingSection: false,
    hasOrgOrCampaignSelected: false,
    availableOrgs: [],
    availableCampaignSelections: [],
    hasMultipleAspectRatios: computed(() => selectedRatios.value.length > 1),
    isFreeTier: false,
    intros: [],
    outros: [],
    selectedIntro: null,
    selectedOutro: null,
    defaultIntro: null,
    defaultOutro: null,
    loadingAssets: false,
    totalDuration: MOMENT.duration,
    selectIntro: () => {},
    selectOutro: () => {},
    publishMode: false,
    totalBuildsCount: computed(() => selectedRatios.value.length),
    confirmBuild: () => {
      film.showBuildDialog = false;
      film.clipBuilding = true;
    },
  });
  watch(() => film.framingConfigured, (v) => (configured.value = v));
  function openBuild() {
    film.showBuildDialog = true;
  }
  function onPOIConfirm() {
    configured.value = true;
    film.framingConfigured = true;
    film.showPOI = false;
  }
  (window as any).__filmSetRatios = (r: string[]) => (selectedRatios.value = r);
</script>
