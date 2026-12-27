<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { Check, Monitor, Sparkles, Video } from 'lucide-vue-next';
  import { Modal } from '@/components/ui/modal';
  import { Input } from '@/components/ui/input';
  import { Button } from '@/components/ui/button';
  import { Select, SelectContent, SelectTrigger, SelectItem, SelectValue } from '@/components/ui/select';
  import { Field } from '@/components/ui/field';
  import { Switch } from '@/components/ui/switch';
  import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
  import { PlatformLogo, platformLabel } from '@/components/ui/platform-logo';
  import { getAllPrompts, type Prompt, type CreatorProfileWithLinks } from '@/services/database';
  import { activity, automations, configure, toggleAutomation } from '@/services/vodAutomation';
  import { scanLimit, type VodRule } from '@/lib/vodAutomation';

  const props = defineProps<{ creator: CreatorProfileWithLinks }>();
  const entry = computed(() => automations.value[props.creator.id]);
  // Twitter search resolves individual broadcasts. Tokend has no native VOD downloader.
  const links = computed(() =>
    props.creator.platform_links
      .map((link) => (String(link.platform) === 'youtube' ? { ...link, platform: 'YouTube' as const } : link))
      .filter((l) => !['twitter', 'tokend'].includes(l.platform))
  );
  const channelId = ref(''),
    promptId = ref(''),
    prompts = ref<Prompt[]>([]);
  const link = computed(() => links.value.find((l) => l.id === channelId.value));
  const open = ref(false),
    saving = ref(false),
    error = ref('');
  const now = ref(false),
    detect = ref(false),
    capped = ref(true);
  const minutes = ref<string | number>(60),
    hours = ref<string | number>(4);
  const range = ref<VodRule['range']>('first');
  const entire = computed(() => range.value === 'entire');
  const rule = computed<VodRule>(() => ({
    channel: link.value!.platform_id,
    platform: link.value!.platform,
    promptId: detect.value ? promptId.value : null,
    range: range.value,
    minutes: Number(minutes.value),
    stopAfterHours: capped.value ? Number(hours.value) : null,
  }));
  const limit = computed(() => {
    if (!link.value) return undefined;
    try {
      return scanLimit(rule.value);
    } catch {
      return undefined;
    }
  });
  const valid = computed(() => limit.value !== undefined);
  const canSave = computed(
    () =>
      link.value &&
      !saving.value &&
      (!detect.value || (valid.value && prompts.value.some((p) => p.id === promptId.value)))
  );
  const status = computed(() => {
    const item = entry.value;
    if (!item) return 'Download new VODs with optional AI clip detection.';
    if (item.paused) return 'Paused';
    if (activity[props.creator.id]) return activity[props.creator.id];
    if (item.error) return item.error;
    if (item.pending) return 'Waiting for download';
    const r = item.rule;
    return (
      'Monitoring · ' +
      platformLabel(r.platform) +
      ' · ' +
      (!r.promptId
        ? 'Download only'
        : r.range === 'entire'
          ? r.stopAfterHours === null
            ? 'Entire VOD'
            : `Up to ${r.stopAfterHours} h`
          : `${r.range === 'first' ? 'First' : 'Last'} ${r.minutes} min`)
    );
  });
  async function edit() {
    const r = entry.value?.rule;
    channelId.value = (
      links.value.find((l) => l.platform === r?.platform && l.platform_id === r.channel) || links.value[0]
    ).id;
    now.value = false;
    detect.value = !!r?.promptId;
    minutes.value = r?.minutes ?? 60;
    hours.value = r?.stopAfterHours ?? 4;
    capped.value = r?.stopAfterHours !== null;
    range.value = r?.range ?? 'first';
    error.value = '';
    open.value = true;
    prompts.value = [];
    promptId.value = r?.promptId ?? '';
    try {
      prompts.value = await getAllPrompts();
      if (!promptId.value) promptId.value = prompts.value[0]?.id ?? '';
    } catch {
      error.value = 'Unable to load detection prompts.';
    }
  }
  async function save() {
    if (!canSave.value) return;
    saving.value = true;
    try {
      await configure(props.creator.id, rule.value, now.value);
      open.value = false;
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
    } finally {
      saving.value = false;
    }
  }
</script>
<template>
  <div v-if="links.length" class="mt-3 border-t border-line-subtle pt-3">
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-2 text-sm font-medium text-fg">
        <Video class="size-4 text-brand" />
        VOD automation
      </span>
      <div class="flex gap-1">
        <Button v-if="entry" size="sm" variant="ghost" @click.stop="toggleAutomation(creator.id)">
          {{ entry.paused ? 'Resume' : 'Pause' }}
        </Button>
        <Button
          size="sm"
          :disabled="!!activity[creator.id]"
          :variant="entry ? 'secondary' : 'brand'"
          @click.stop="edit"
        >
          {{ entry ? 'Edit' : 'Set up' }}
        </Button>
      </div>
    </div>
    <p class="mt-2 break-words text-xs text-fg-muted">{{ status }}</p>
  </div>
  <Modal
    v-if="open && link"
    :open="open"
    title="VOD automation"
    :description="`Download new VODs from ${creator.name} automatically.`"
    :icon="Sparkles"
    tone="ai"
    size="md"
    :dismissible="!saving"
    :hide-close="saving"
    @close="open = false"
  >
    <div class="flex flex-col gap-4">
      <Field label="Channel">
        <Select v-model="channelId">
          <SelectTrigger aria-label="Channel">
            <div class="flex items-center gap-2">
              <PlatformLogo :platform="link.platform" size="md" />
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="item in links" :key="item.id" :value="item.id">
              {{ platformLabel(item.platform) }} · {{ item.display_name || item.platform_id }}
            </SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <div class="flex flex-col divide-y divide-line-subtle border-y border-line-subtle">
        <label class="flex cursor-pointer items-center gap-3 py-2.5">
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-medium text-fg">Download the latest VOD now</span>
            <span class="mt-0.5 block text-xs text-fg-muted">Leave off to start with the next upload.</span>
          </span>
          <Switch v-model="now" aria-label="Download the latest VOD now" />
        </label>
        <label class="flex cursor-pointer items-center gap-3 py-2.5">
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-medium text-fg">Run AI clip detection</span>
            <span class="mt-0.5 block text-xs text-fg-muted">
              {{
                detect ? 'Find clips automatically after each download.' : 'Download only. No detection credits used.'
              }}
            </span>
          </span>
          <Switch v-model="detect" aria-label="Run AI clip detection" />
        </label>
      </div>
      <template v-if="detect">
        <Field label="Detection prompt" :error="!prompts.length ? 'No detection prompts available.' : undefined">
          <Select v-model="promptId">
            <SelectTrigger aria-label="Detection prompt"><SelectValue placeholder="Select a prompt" /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="item in prompts" :key="item.id" :value="item.id">{{ item.name }}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="How much of each VOD should AI scan?"
          :error="
            valid
              ? undefined
              : entire
                ? 'Enter a positive duration in hours.'
                : 'Enter a positive whole number of minutes.'
          "
        >
          <div class="flex items-center gap-2 text-sm text-fg">
            <Select v-model="range">
              <SelectTrigger aria-label="Detection range" :style="{ width: entire ? '100%' : '120px' }">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="first">First</SelectItem>
                <SelectItem value="last">Last</SelectItem>
                <SelectItem value="entire">Entire VOD</SelectItem>
              </SelectContent>
            </Select>
            <template v-if="!entire">
              <Input v-model="minutes" inputmode="numeric" aria-label="Minutes to scan" style="width: 76px" />
              minutes
            </template>
          </div>
          <p v-if="!entire" class="text-xs text-fg-muted">
            The full VOD downloads. Only the selected portion uses credits.
          </p>
          <template v-else>
            <div class="flex items-center gap-2 text-sm text-fg mt-2">
              <label for="stop" class="font-medium">Auto-stop detection{{ capped ? ' after' : '' }}</label>
              <template v-if="capped">
                <Input v-model="hours" inputmode="decimal" aria-label="Hours of footage to scan" style="width: 64px" />
                {{ +hours === 1 ? 'hour' : 'hours' }}
              </template>
              <Switch id="stop" class="ml-auto" v-model="capped" aria-label="Auto-stop detection" />
            </div>
            <p class="text-xs text-fg-muted" v-if="capped">
              Limit the footage AI scans to avoid spending extra credits on long streams.
              <span v-if="limit != null && limit < 480">
                An 8-hour VOD still downloads in full, but detection costs {{ limit }} credits instead of 480.
              </span>
              <span v-else-if="valid">At this limit, an 8-hour VOD uses all 480 credits.</span>
            </p>
            <p v-else class="text-xs text-warning">
              AI scans every minute. An 8-hour VOD uses 480 credits, and longer streams cost more.
            </p>
          </template>
        </Field>
        <div v-if="valid" class="rounded-lg border border-line-subtle bg-surface px-3 py-2 text-xs text-fg-muted">
          <div class="flex justify-between">
            <span>Standard detection · Personal</span>
            <span>1 credit / minute</span>
          </div>
          <div class="mt-2 flex justify-between border-t border-line-subtle pt-2 font-semibold text-fg">
            <span>Maximum per VOD</span>
            <span>{{ limit === null ? 'No limit' : limit + ' credits' }}</span>
          </div>
        </div>
      </template>
      <p v-if="error" role="alert" class="text-xs text-danger">{{ error }}</p>
      <Alert variant="info">
        <Monitor />
        <AlertTitle>Keep Clippster running</AlertTitle>
        <AlertDescription>
          You can minimize the app. Checks pause when you quit Clippster or your computer sleeps.
        </AlertDescription>
      </Alert>
    </div>
    <template #footer>
      <Button variant="ghost" :disabled="saving" @click="open = false">Cancel</Button>
      <Button variant="primary" :disabled="!canSave" :loading="saving" @click="save">
        <Check />
        {{ entry?.paused ? 'Save and resume' : entry ? 'Save changes' : 'Enable automation' }}
      </Button>
    </template>
  </Modal>
</template>
