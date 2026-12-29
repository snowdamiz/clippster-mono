<script setup lang="ts">
  import { computed, ref, onBeforeUnmount } from 'vue';
  import { open } from '@tauri-apps/plugin-dialog';
  import { Button } from '@/components/ui/button';
  import { useProject } from '../projectContext';
  import { HyperframesWorkspace } from '../runtime/workspace';
  import { hyperframesRequest } from '../runtime/hyperframesClient';
  import { arrange, defaults, voiceIssues, type VoiceFile } from '../director/production';
  import type { VideoPlan } from '../types';
  import ProductionSettings from './ProductionSettings.vue';
  const project = useProject();
  const { session, document: cut, plan, goCost, policy, hasExample } = project;
  const modal = ref<HTMLDialogElement>();
  const draft = ref<VideoPlan>();
  const settings = ref({ ...defaults });
  const error = ref(''),
    status = ref(''),
    upload = ref('');
  const total = computed(() => draft.value?.beats.reduce((t, b) => t + Number(b.seconds), 0) || 0);
  const synth = computed(() => !['off', 'upload'].includes(settings.value.voice));
  let audio: HTMLAudioElement | undefined, task: AbortController | undefined;
  function cancel() {
    task?.abort();
    audio?.pause();
  }
  onBeforeUnmount(cancel);
  function show() {
    const existing = cut.value?.storyboard;
    const value = existing ?? plan.value;
    if (!value) return;
    const { beats, title, goal, notes, direction, review, seconds, aspect, tone } = value;
    draft.value = JSON.parse(JSON.stringify({ beats, title, goal, notes, direction, review, seconds, aspect, tone }));
    settings.value = { ...defaults, ...(existing?.settings ?? session.value?.production) };
    if (hasExample.value) settings.value.style = 'reference';
    else if (settings.value.style === 'reference') settings.value.style = 'auto';
    upload.value = error.value = '';
    modal.value?.showModal();
  }
  async function choose() {
    const file = await open({
      multiple: false,
      filters: [{ name: 'Narration', extensions: ['wav', 'mp3', 'm4a', 'flac', 'ogg', 'aac'] }],
    });
    if (file) upload.value = file;
  }
  async function prepare(index?: number) {
    const current = session.value,
      board = draft.value;
    if (!current || !board || status.value) return;
    error.value = '';
    audio?.pause();
    const controller = (task = new AbortController());
    const { signal } = controller;
    const preview = index !== undefined;
    status.value = 'Preparing storyboard…';
    try {
      if (!preview && total.value > (policy.value?.max_output_seconds ?? 3600))
        throw Error('The storyboard exceeds the project duration limit.');
      let files: (VoiceFile | null)[] = [];
      const voice = settings.value.voice;
      if (voice === 'upload' && !upload.value) {
        const prior = cut.value?.storyboard;
        if (prior?.settings.voice !== 'upload') throw Error('Choose a recording first.');
        files = prior.cues;
      } else if (voice !== 'off') {
        const lines = voice === 'upload' ? [''] : board.beats.map((b) => b.narration?.trim() || '');
        const { projectDir } = await HyperframesWorkspace.open(current.id);
        status.value = 'Preparing voice on this device…';
        files = await hyperframesRequest(
          'narrate',
          {
            projectDir,
            ...settings.value,
            upload: upload.value,
            lines: index === undefined ? lines : [lines[index]],
            preview,
          },
          { signal, onProgress: (n) => (status.value = 'Preparing voice · ' + Math.round(n * 100) + '%') }
        );
        if (preview) {
          if (!files[0]?.wav) throw Error('Enter a short voice line first.');
          audio = new Audio('data:audio/wav;base64,' + files[0].wav);
          audio.volume = Math.min(1, settings.value.volume);
          await audio.play();
          return;
        }
      }
      const arranged = arrange(board, settings.value, files, !!cut.value);
      if (signal.aborted || current.id !== session.value?.id) return;
      if (cut.value) {
        const next = { ...cut.value, storyboard: arranged };
        const [issue] = voiceIssues(next);
        if (issue) throw Error(issue);
        await project.applyEdit(next);
        modal.value?.close();
      } else {
        await project.saveProduction(arranged.settings);
        if (signal.aborted || current.id !== session.value?.id) return;
        modal.value?.close();
        await project.build(arranged);
      }
    } catch (e) {
      if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e);
    } finally {
      status.value = '';
      task = undefined;
    }
  }
</script>
<template>
  <Button variant="primary" block :disabled="!!project.running.value || !!project.planPending.value" @click="show">
    {{ cut ? 'Edit voiceover' : 'Review storyboard' }} · {{ cut ? 'Free' : plan?.beats.length + ' scenes' }}
  </Button>
  <Teleport to="body">
    <dialog ref="modal" class="board" aria-label="Production storyboard" @close="cancel">
      <template v-if="draft">
        <header>
          <div>
            <small>{{ draft.goal || 'Production' }} · {{ total.toFixed(1) }} s</small>
            <h2>{{ draft.title }}</h2>
          </div>
          <Button variant="ghost" @click="modal?.close()">Cancel</Button>
        </header>
        <fieldset :disabled="!!status">
          <details v-if="draft.direction" class="treatment">
            <summary>Visual treatment</summary>
            <p>{{ draft.direction }}</p>
          </details>
          <ProductionSettings
            v-model="settings"
            :locked="!!cut"
            :reference="hasExample"
            :playbook="!!session?.playbook_enabled"
          />
          <Button v-if="settings.voice === 'upload'" variant="secondary" @click="choose">
            {{
              upload.split(/[\\/]/).pop() ||
              (cut?.storyboard?.settings.voice === 'upload' ? 'Replace recording' : 'Choose recording')
            }}
          </Button>
          <aside v-if="draft.review && !cut">
            <b>Before you approve</b>
            <p>{{ draft.review }}</p>
          </aside>
          <section v-for="(beat, i) in draft.beats" :key="i">
            <div class="flex items-center justify-between">
              <strong>{{ String(i + 1).padStart(2, '0') }} · {{ beat.kind }}</strong>
              <label>
                <input v-model.number="beat.seconds" :disabled="!!cut" type="number" step="0.1" min="0.5" max="300" />
                seconds
              </label>
            </div>
            <p v-if="cut">{{ beat.what }}</p>
            <template v-else>
              <label>
                On screen
                <textarea v-model="beat.what" maxlength="1200" />
              </label>
              <label>
                Display text
                <input v-model="beat.words" maxlength="500" />
              </label>
              <div class="grid grid-cols-2 gap-3">
                <label>
                  Camera & motion
                  <textarea v-model="beat.motion" maxlength="600" />
                </label>
                <label>
                  Sound
                  <textarea v-model="beat.sound" maxlength="600" />
                </label>
              </div>
            </template>
            <div v-if="synth" class="flex items-end gap-3">
              <label class="grow">
                Voiceover
                <textarea v-model="beat.narration" maxlength="500" placeholder="Leave blank for silence" />
              </label>
              <Button variant="secondary" :disabled="!beat.narration?.trim()" @click="prepare(i)">Listen</Button>
            </div>
          </section>
        </fieldset>
        <footer>
          <span role="status" :class="{ 'text-red-300': error }">
            {{
              error ||
              status ||
              (cut
                ? 'Updates voice only. Picture timing stays fixed.'
                : 'Voice timing adapts to fit your total duration.')
            }}
          </span>
          <Button variant="primary" :disabled="!!status" @click="prepare()">
            {{ cut ? 'Apply voice · Free' : 'Approve & build · ' + goCost + ' credits' }}
          </Button>
        </footer>
      </template>
    </dialog>
  </Teleport>
</template>
<style scoped>
  .treatment,
  aside {
    font-size: 13px;
    line-height: 1.5;
    color: #bdc6d1;
  }
  .treatment summary {
    cursor: pointer;
    color: #d0dae6;
    font-weight: 600;
  }
  .treatment p,
  aside p {
    margin-top: 6px;
  }
  aside {
    padding: 10px 14px;
    background: #211f1d;
    border-radius: 8px;
    border-left: 2px solid #ebbc78;
  }
  aside b {
    color: #f2c68f;
  }
  section > div {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
  }
  section > div.grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  section .grow {
    flex: 1;
  }
  footer button {
    flex-shrink: 0;
    background: #ebf1f8;
    border-radius: 8px;
    color: #111725;
    padding: 10px 14px;
    font-weight: 600;
  }
  .board {
    margin: auto;
    width: min(730px, 94vw);
    max-height: 90vh;
    background: #101216;
    color: #edf0f4;
    border: 1px solid #343841;
    border-radius: 16px;
    font-size: 14px;
  }
  .board::backdrop {
    background: #000a;
  }
  header,
  footer {
    position: sticky;
    top: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 16px 24px;
    background: #14171d;
    border-bottom: 1px solid #30343b;
    z-index: 1;
  }
  footer {
    top: auto;
    bottom: 0;
    border-top: 1px solid #30343b;
    font-size: 13px;
  }
  h2 {
    font-size: 19px;
    font-weight: 600;
  }
  small,
  strong {
    color: #85def9;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  fieldset,
  section {
    display: grid;
    gap: 14px;
    padding: 20px;
  }
  section {
    background: #191c22;
    border: 1px solid #343841;
    border-radius: 12px;
  }
  label {
    font-size: 12px;
    color: #b5bfcd;
  }
  textarea,
  input {
    display: block;
    margin-top: 4px;
    background: #101216;
    border: 1px solid #353945;
    border-radius: 6px;
    padding: 7px;
    font-size: 14px;
    width: 100%;
    color: #eef;
  }
  input[type='number'] {
    width: 75px;
    display: inline-block;
  }
</style>
