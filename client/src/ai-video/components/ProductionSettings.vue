<script setup lang="ts">
  import { styles, voices, type Production } from '../director/production';
  const value = defineModel<Production>({ required: true });
  defineProps<{ locked?: boolean; reference?: boolean; playbook?: boolean }>();
</script>
<template>
  <div class="production grid gap-3 text-sm text-fg">
    <div class="grid grid-cols-2 gap-3">
      <label>
        Creative direction
        <select v-model="value.style" :disabled="locked || reference">
          <option
            v-for="(label, key) in styles"
            :key="key"
            :value="key"
            :disabled="(key === 'reference' && !reference) || (key === 'creator' && playbook === false)"
          >
            {{ label }}
          </option>
        </select>
      </label>
      <label>
        Voiceover
        <select v-model="value.voice">
          <option v-for="(label, key) in voices" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
    </div>
    <template v-if="value.voice !== 'off'">
      <div class="flex gap-5">
        <label v-if="value.voice !== 'upload'" class="flex-1">
          Speed · {{ value.speed }}×
          <input v-model.number="value.speed" type="range" min="0.7" max="1.4" step="0.05" />
        </label>
        <label class="flex-1">
          Volume · {{ Math.round(value.volume * 100) }}%
          <input v-model.number="value.volume" type="range" min="0" max="1.5" step="0.05" />
        </label>
      </div>
      <template v-if="value.voice !== 'upload'">
        <details>
          <summary class="cursor-pointer">Pronunciation</summary>
          <label>
            One replacement per line
            <textarea v-model="value.pronunciation" maxlength="2000" placeholder="Clippster=Clipster" />
          </label>
        </details>
        <p class="text-xs text-fg-subtle">
          English · Kokoro runs on this device after the first download. Preview and edit lines for free before
          building.
        </p>
      </template>
      <p v-else class="text-xs text-fg-subtle">
        Choose a recording in the storyboard. Voice files stay on this device.
      </p>
    </template>
  </div>
</template>
<style scoped>
  .production {
    display: grid;
    gap: 12px;
    container-type: inline-size;
  }
  .production > div {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @container (max-width: 360px) {
    .production > div.grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .production label {
    min-width: 0;
  }
  .production :is(select, textarea, input) {
    display: block;
    width: 100%;
    margin-top: 5px;
    accent-color: #38bdf8;
  }
  .production :is(select, textarea) {
    background: #171a20;
    color: #eee;
    border: 1px solid #373a42;
    border-radius: 7px;
    padding: 7px;
  }
</style>
