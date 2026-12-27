<script setup lang="ts">
  import { computed, ref } from 'vue';
  import PanelHeader from '../components/chrome/PanelHeader.vue';
  import Monitor from './Monitor.vue';
  import { useMulticam } from './useMulticam';
  const {
    retainsShots,
    selected,
    useSelection,
    scene,
    scenes,
    newScene,
    switchScene,
    assets,
    draft,
    active,
    track,
    range,
    dirty,
    message,
    replace,
    monitors,
    activePart,
    automatic,
    state,
    failed,
    busy,
    options,
    proposed,
    waveforms,
    url,
    toggle,
    offset,
    master,
    create,
    cut,
    reset,
    sync,
    timecode,
    mosaic,
    analyze,
    cancel,
  } = useMulticam();
  const tab = ref('Sync');
  const cols = computed(() => Math.ceil(Math.sqrt(draft.value.angles.length)));
  const rows = computed(() => Math.ceil(draft.value.angles.length / cols.value));
  const ready = computed(() => !busy.value && !!range.value);
  const masterValue = computed({ get: () => draft.value.master?.id ?? '', set: master });
</script>
<template>
  <div class="flex min-w-0 flex-1 text-xs text-fg">
    <aside class="w-56 shrink-0 overflow-y-auto border-r border-line-subtle bg-panel lg:w-64">
      <PanelHeader title="Multicam" />
      <fieldset :disabled="!!busy" class="space-y-3 p-3">
        <select
          v-if="scenes.length > 1"
          aria-label="Active scene"
          class="w-full rounded bg-surface p-2"
          :value="scene"
          @change="switchScene(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="s in scenes" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <p v-if="newScene" class="text-fg-subtle">
          This timeline contains edits. Creating a sequence opens a new scene and preserves the current one.
        </p>
        <div v-if="!track && selected.size >= 2 && selected.size <= 16" class="space-y-2">
          <button class="w-full rounded border border-line p-2" @click="useSelection(false)">
            Use {{ selected.size }} selected sources
          </button>
          <button class="text-brand" @click="useSelection(true)">Use timeline alignment</button>
        </div>
        <div class="flex justify-between">
          Camera angles
          <span class="text-fg-subtle">{{ draft.angles.length }} of 16</span>
        </div>
        <p v-if="!assets.some((a) => a.type === 'video')" class="text-fg-subtle">
          Import at least two videos from Media, then select them here.
        </p>
        <div class="max-h-56 space-y-1 overflow-y-auto">
          <label
            v-for="a in assets.filter((x) => x.type === 'video')"
            :key="a.id"
            class="flex cursor-pointer items-center gap-2 rounded p-1 hover:bg-surface-hover"
            :class="active === a.id ? 'bg-brand-soft text-brand' : ''"
          >
            <input
              type="checkbox"
              :checked="draft.angles.some((c) => c.id === a.id)"
              :disabled="draft.angles.length >= 16 && !draft.angles.some((c) => c.id === a.id)"
              @change="toggle(a.id)"
            />
            <img v-if="a.thumbnailUrl" class="h-9 w-14 rounded object-cover" :src="a.thumbnailUrl" alt="" />
            <span class="truncate" :title="a.name">{{ a.name }}</span>
          </label>
        </div>
        <label class="block border-t border-line-subtle pt-3">
          Master audio
          <select v-model="masterValue" class="mt-2 w-full rounded bg-surface p-2">
            <option value="">Audio follows video</option>
            <option
              v-for="a in assets.filter((x) => x.type === 'audio' || draft.angles.some((c) => c.id === x.id))"
              :key="a.id"
              :value="a.id"
            >
              {{ a.name }}
            </option>
          </select>
        </label>
        <label
          v-if="draft.master && !draft.angles.some((a) => a.id === draft.master?.id)"
          class="flex items-center justify-between"
        >
          Audio offset (s)
          <input v-model.number="draft.master.offset" type="number" step=".01" class="w-20 rounded bg-surface p-1" />
        </label>
        <p class="text-fg-subtle">
          {{
            range ? 'Shared footage · ' + range.duration.toFixed(2) + ' s' : 'Select cameras with overlapping footage.'
          }}
        </p>
        <button
          v-if="dirty"
          class="w-full rounded bg-fg p-2 text-panel disabled:opacity-40"
          :disabled="!ready"
          @click="create()"
        >
          {{ track ? (retainsShots ? 'Update sequence' : 'Rebuild sequence') : 'Create sequence' }}
        </button>
        <button v-if="dirty && track" class="text-brand" @click="reset">Discard setup changes</button>
      </fieldset>
      <div class="space-y-2 px-3 pb-3">
        <label class="flex items-center gap-2">
          <input v-model="automatic" type="checkbox" class="accent-brand" />
          Auto-optimize 5+ cameras
        </label>
        <p role="status" class="text-fg-subtle">
          <template v-if="state === 'building' || state === 'loading'">
            Optimizing preview… You can keep editing.
          </template>
          <template v-else-if="state === 'ready'">Optimized preview active</template>
          <template v-else-if="state === 'failed'">Optimization failed. Using direct playback.</template>
          <template v-else>Direct playback</template>
        </p>
        <button
          v-if="state === 'failed' || (state === 'direct' && (draft.angles.length <= 4 || !automatic))"
          class="w-full rounded border border-line p-2 disabled:opacity-40"
          :disabled="!ready"
          @click="mosaic"
        >
          {{ state === 'failed' ? 'Retry optimization' : 'Optimize preview' }}
        </button>
      </div>
      <div class="px-3 pb-3" role="status">
        {{ busy || message }}
        <button v-if="busy" class="text-brand" @click="cancel">Cancel</button>
      </div>
    </aside>
    <div class="flex min-w-0 flex-1 flex-col bg-canvas xl:flex-row">
      <div class="flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-3 overflow-auto p-3">
        <div class="flex justify-between text-fg-subtle">
          Camera angles
          <span v-if="range">{{ cols }} × {{ rows }}</span>
        </div>
        <div
          v-if="range"
          class="relative w-full shrink-0 bg-black"
          :style="{ aspectRatio: String((cols * 16) / (rows * 9)) }"
        >
          <Monitor
            v-for="part in monitors"
            :key="part.url"
            @ready="part.ready = true"
            @failed="failed(part)"
            :class="{ invisible: part !== activePart || !part.ready }"
            :url="part.url"
            :start="-part.start"
            class="absolute inset-0"
          />
          <div
            class="absolute inset-0 grid"
            :style="{
              gridTemplateColumns: 'repeat(' + cols + ',minmax(0,1fr))',
              gridTemplateRows: 'repeat(' + rows + ',minmax(0,1fr))',
            }"
          >
            <button
              v-for="(a, i) in draft.angles"
              :key="a.id"
              class="relative min-h-0 overflow-hidden border-2"
              :class="active === a.id ? 'border-brand' : 'border-canvas'"
              :disabled="dirty || !!busy"
              :title="a.name"
              @click="cut(a.id)"
            >
              <Monitor v-if="state !== 'ready' && url(a.id)" :url="url(a.id)" :start="range.origin + a.offset" />
              <span class="absolute bottom-1 left-1 max-w-[90%] truncate rounded bg-black/75 px-1 text-white">
                {{ i + 1 }} · {{ a.name }}
              </span>
            </button>
          </div>
        </div>
        <p v-else class="text-fg-subtle">Select 2–16 cameras and set their offsets.</p>
        <div v-if="!dirty" class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-fg-subtle">1–9 · Shift + 1–7 for 10–16</span>
          <button class="rounded border border-line px-2 py-1" @click="replace = !replace">
            {{ replace ? 'Replace current shot' : 'Cut at playhead' }} ⌄
          </button>
        </div>
      </div>
      <div class="flex min-h-0 min-w-0 flex-1 flex-col" data-tour-id="tour-editor-preview">
        <div class="flex h-8 shrink-0 items-center justify-between gap-2 px-3 text-fg-subtle">
          Program
          <span class="truncate text-brand">{{ draft.angles.find((a) => a.id === active)?.name }}</span>
        </div>
        <div class="min-h-0 flex-1"><slot /></div>
      </div>
    </div>
    <aside class="w-56 shrink-0 overflow-y-auto border-l border-line-subtle bg-panel lg:w-72 xl:w-80">
      <div class="flex h-9 border-b border-line-subtle">
        <button
          v-for="t in ['Sync', 'AI Director']"
          :key="t"
          class="flex-1"
          :class="tab === t ? 'border-b-2 border-brand' : 'text-fg-subtle'"
          @click="tab = t"
        >
          {{ t }}
        </button>
      </div>
      <fieldset class="space-y-4 p-3" :disabled="!!busy">
        <template v-if="tab === 'Sync'">
          <p class="text-fg-subtle">
            The first camera is the reference. Positive offsets skip source frames. Set rough offsets for long streams,
            then match up to three minutes of overlapping audio.
          </p>
          <div v-for="(a, i) in draft.angles" :key="a.id" class="space-y-2">
            <label class="flex items-center justify-between gap-2">
              <span class="truncate">{{ i + 1 }} · {{ a.name }}</span>
              <input
                :aria-label="a.name + ' offset in frames'"
                type="number"
                step="1"
                class="w-20 rounded bg-surface p-1"
                :value="Math.round(a.offset * draft.fps)"
                @change="offset(a, ($event.target as HTMLInputElement).valueAsNumber / draft.fps)"
              />
              f
            </label>
            <div v-if="waveforms[a.id]" class="flex h-9 items-center gap-px">
              <i
                v-for="(v, j) in waveforms[a.id]"
                :key="j"
                class="flex-1 bg-brand"
                :style="{ height: Math.max(2, v * 100) + '%' }"
              />
            </div>
          </div>
          <button
            class="w-full rounded border border-line p-2 disabled:opacity-40"
            :disabled="draft.angles.length < 2"
            @click="sync"
          >
            Match audio waveforms
          </button>
          <button
            class="w-full rounded border border-line p-2 disabled:opacity-40"
            :disabled="draft.angles.length < 2"
            @click="timecode"
          >
            Match embedded timecode
          </button>
        </template>
        <template v-else>
          <label class="flex justify-between">
            Editing style
            <select v-model="options.mode" class="rounded bg-surface p-1">
              <option v-for="m in ['Podcast', 'Interview', 'Gaming', 'Multi-stream', 'Event', 'Custom']" :key="m">
                {{ m }}
              </option>
            </select>
          </label>
          <label class="block">
            Minimum shot · {{ options.minimum }} s
            <input v-model.number="options.minimum" type="range" min="1" max="15" class="block w-full" />
          </label>
          <label class="flex justify-between">
            Follow speaker mic levels
            <input v-model="options.follow" type="checkbox" />
          </label>
          <label class="flex justify-between">
            Choose best angle
            <input v-model="options.best" type="checkbox" />
          </label>
          <label class="block">
            Reaction sensitivity · {{ options.reactions }}%
            <input v-model.number="options.reactions" type="range" class="block w-full" />
          </label>
          <p class="text-fg-subtle">
            Local analysis uses face movement and audio levels. Use separate speaker mics for reliable switching. Set
            camera roles and priority (0–10).
          </p>
          <div v-for="(a, i) in draft.angles" :key="a.id" class="space-y-2">
            <div class="flex items-center gap-2">
              <span class="min-w-0 flex-1 truncate">{{ i + 1 }} · {{ a.name }}</span>
              <select v-model="a.role" :aria-label="a.name + ' role'" class="rounded bg-surface p-1">
                <option v-for="role in ['Speaker', 'Reaction', 'Facecam', 'Gameplay', 'Wide']" :key="role">
                  {{ role }}
                </option>
              </select>
              <input
                v-model.number="a.priority"
                :aria-label="a.name + ' priority'"
                type="range"
                min="0"
                max="10"
                class="w-12"
              />
            </div>
            <select
              v-if="assets.some((x) => x.type === 'audio')"
              v-model="a.micId"
              :aria-label="a.name + ' speaker microphone'"
              class="w-full rounded bg-surface p-1"
            >
              <option :value="undefined">Camera microphone</option>
              <option v-for="mic in assets.filter((x) => x.type === 'audio')" :key="mic.id" :value="mic.id">
                {{ mic.name }} · from sequence start
              </option>
            </select>
          </div>
          <button class="w-full rounded bg-fg p-2 text-panel disabled:opacity-40" :disabled="!ready" @click="analyze">
            Analyze cameras
          </button>
          <template v-if="proposed.length">
            <button class="w-full rounded border border-line p-2" @click="create(proposed)">
              Apply {{ proposed.length }} {{ proposed.length === 1 ? 'shot' : 'shots' }}
            </button>
            <div v-for="c in proposed.slice(0, 30)" :key="c.time" class="truncate">
              {{ c.time.toFixed(2) }} s · {{ draft.angles.find((a) => a.id === c.id)?.name }}
            </div>
          </template>
        </template>
      </fieldset>
    </aside>
  </div>
</template>
