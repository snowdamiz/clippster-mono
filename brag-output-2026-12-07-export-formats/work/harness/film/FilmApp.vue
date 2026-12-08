<script setup lang="ts">
  /**
   * Film harness page. Mirrors pages/AIVideoSession.vue's template (header +
   * sidebar + result stage + timeline + export dialog) and mounts the REAL
   * components inside it, with a fixture project object in place of
   * useAIVideoProject() (which needs the Clippster API, Tauri and SQLite).
   */
  import { computed, reactive, ref } from 'vue';
  import { invoke } from '@tauri-apps/api/core';
  import { join, videoDir } from '@tauri-apps/api/path';
  import { Download, Wand2 } from 'lucide-vue-next';
  import SessionHeader from '@/components/create/SessionHeader.vue';
  import SessionTitle from '@/components/create/SessionTitle.vue';
  import { Badge } from '@/components/ui/badge';
  import { Button } from '@/components/ui/button';
  import ResultStage from '@/ai-video/components/ResultStage.vue';
  import AIVideoSidebar from '@/ai-video/components/AIVideoSidebar.vue';
  import AIVideoExportDialog from '@/ai-video/components/AIVideoExportDialog.vue';
  import { provideProject } from '@/ai-video/projectContext';
  import { getConfiguredFramingConfigs, pairExportVariants } from '@/editor/lib/export-framing';
  import type { EditDocument, MediaItem } from '@/ai-video/types';
  import type { ManualFramingConfigs } from '@/types';

  const NAME = 'Lantern Street, Ep. 4';
  const media = ref<MediaItem[]>([
    {
      id: 'm_lantern',
      name: 'lantern-street-raw.mp4',
      kind: 'video',
      path: 'C:\\Users\\demo\\Videos\\raw\\lantern-street-raw.mp4',
      duration: 12,
      width: 1920,
      height: 1080,
      hasAudio: false,
      contentHash: 'fixture',
    },
  ]);
  const shot = (id: string, sourceIn: number, duration: number, description: string, transitionIn = 'cut') => ({
    id,
    mediaId: 'm_lantern',
    scene: null,
    sourceIn,
    duration,
    speed: 1,
    move: 'none',
    transitionIn,
    refShot: null,
    description,
    alternates: [],
  });
  const document = ref<EditDocument>({
    title: NAME,
    format: { width: 1920, height: 1080, fps: 30 },
    music: null,
    clipAudio: 1,
    shots: [
      shot('s1', 0, 4, 'Lanterns over the stalls'),
      shot('s2', 4, 4, 'Juno lifts the dumplings'),
      shot('s3', 8, 4, 'Steam and the Lantern St. sign'),
    ] as any,
    overlays: [],
  });
  const session = ref<any>({ id: 41, name: NAME, status: 'ready', document: document.value, media_items: media.value, composition_files: {}, reference: null, reference_blueprint: null, aspect_ratio: null, motion_graphics: 'light', messages: [] });
  const exportState = ref<any>(null);
  const project: any = {
    session,
    document,
    blueprint: ref(null),
    media,
    song: ref(null),
    running: ref(null),
    previewUrl: ref('fixture://lantern-street'),
    previewError: ref(null),
    revision: ref(1),
    history: ref([]),
    policy: ref({ max_output_seconds: 3600 }),
    exportState,
    loading: ref(false),
    stage: ref('result'),
    hasPlanChat: ref(false),
    clips: computed(() => media.value),
    hasExample: ref(false),
    needsExampleAnalysis: ref(false),
    aspect: ref('16:9'),
    motionGraphics: ref('light'),
    plan: ref(null),
    planPending: ref(null),
    planDraft: ref(''),
    pendingMessage: ref(null),
    working: ref(null),
    analysis: reactive({ example: null, exampleError: null, clips: null, clipsError: null }),
    canBuild: ref(false),
    goCost: ref(null),
    exampleDraft: ref(null),
    speechPending: ref(null),
    speechError: ref(null),
    fileExtension: (p: string) => p.split('.').pop() ?? '',
    fileName: (p: string) => p.split(/[\\/]/).pop() ?? p,
    mediaThumbnail: () => null,
    pickFiles: async () => [],
    revise() {},
    sendPlan() {},
    cancel() {},
    build() {},
    addMedia() {},
    removeMedia() {},
    setAspect() {},
    setMotionGraphics() {},
    retryPreview() {},
    applyEdit() {},
    editText() {},
    applyComposition() {},
    undo() {},
    rename() {},
    // Same steps as useAIVideoProject.exportVideo, minus the Hyperframes render:
    // the progress ticks and the master file are fixture.
    async exportVideo() {
      exportState.value = { progress: 0, path: null, error: null };
      const requested = await join(await videoDir(), 'lantern-street-ep-4.mp4');
      const steps = (window as any).__renderSteps ?? [12, 31, 54, 76, 93, 100];
      for (const p of steps) {
        await new Promise((r) => setTimeout(r, (window as any).__renderStepMs ?? 250));
        exportState.value.progress = p;
        (window as any).__progress?.(p);
      }
      exportState.value = { progress: 100, path: requested, error: null };
    },
    // Same body as useAIVideoProject.exportVariants: the real helpers build the
    // payload and the (mocked) Tauri command receives it.
    async exportVariants(ratios: string[], configs: ManualFramingConfigs) {
      const state = exportState.value;
      const masterPath = state.path;
      exportState.value = { ...state, progress: 78, path: null, error: null };
      const paths = await invoke<string[]>('build_editor_export_variants', {
        videoPath: masterPath,
        duration: 12,
        aspectRatios: ratios,
        manualFramingConfigs: getConfiguredFramingConfigs(ratios, configs),
        quality: 'high',
        frameRate: 30,
      });
      const variants = pairExportVariants(ratios, paths);
      exportState.value = { progress: 100, path: masterPath, error: null, variants };
      return variants;
    },
  };
  provideProject(project);
  (window as any).film = project;

  const showExport = ref(false);
  (window as any).filmUi = { showExport };
  const exporting = computed(() => {
    const state = exportState.value;
    return !!state && !state.path && !state.error;
  });
</script>

<template>
  <div class="flex h-screen w-screen flex-col overflow-hidden bg-panel">
    <SessionHeader :title="NAME" :icon="Wand2" back-label="Back to projects">
      <template #title>
        <SessionTitle :title="NAME" />
      </template>
      <template #badge>
        <Badge variant="success" class="hidden sm:inline-flex">Ready</Badge>
        <Badge variant="brand" class="hidden sm:inline-flex">Beta</Badge>
      </template>
      <template #actions>
        <Button variant="primary" size="sm" data-film="export-btn" :loading="exporting" @click="showExport = true">
          <Download v-if="!exporting" />
          Export
        </Button>
      </template>
    </SessionHeader>
    <div class="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div class="flex min-h-0 flex-1 overflow-hidden">
        <AIVideoSidebar />
        <main class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface-sunken">
          <ResultStage />
        </main>
      </div>
      <div
        id="ai-video-timeline"
        class="h-[clamp(190px,32vh,300px)] max-h-[48%] shrink-0 overflow-hidden border-t border-line-subtle bg-panel"
      />
    </div>
    <AIVideoExportDialog v-model="showExport" />
  </div>
</template>
