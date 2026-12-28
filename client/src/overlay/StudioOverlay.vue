<script setup>
  import { computed, onMounted, ref, shallowRef, watch } from 'vue';
  import { useRoute } from 'vue-router';
  import StudioPanel from '@/components/studio/StudioPanel.vue';
  import { listOverlays, loadOverlay, errorText } from './library';
  import { studioSource } from './studio';

  defineProps({ disabled: Boolean });
  const emit = defineEmits(['change']);
  const route = useRoute();
  const rows = ref([]),
    project = shallowRef(null),
    idx = ref(0),
    loading = ref(true),
    error = ref(''),
    choice = ref('');
  const camera = ref(-1),
    screen = ref(-1);
  const scene = computed(() => project.value?.scenes[idx.value]);
  const frames = computed(() => scene.value?.layers.filter((l) => l.frame && !l.hide && !l.bar) || []);
  function show() {
    emit(
      'change',
      scene.value
        ? studioSource(project.value, scene.value, {
            camera: frames.value[camera.value],
            screen: frames.value[screen.value],
          })
        : null
    );
  }
  watch(scene, () => {
    camera.value = frames.value.findIndex((l) => /webcam|camera|host/i.test(l.role || l.name || l.txt));
    if (camera.value < 0) camera.value = frames.value.findIndex((l) => l.name === 'Guest');
    screen.value = frames.value.findIndex(
      (l, i) => i !== camera.value && /screen|gameplay|guest/i.test(l.role || l.name)
    );
    show();
  });
  async function choose(id, index) {
    choice.value = id;
    error.value = '';
    if (!id) {
      project.value = null;
      return;
    }
    loading.value = true;
    try {
      const p = await loadOverlay(id);
      idx.value = p.scenes[index] ? Number(index) : p.idx;
      project.value = p;
    } catch (e) {
      error.value = errorText(e);
      choice.value = project.value ? String(project.value.id) : '';
    } finally {
      loading.value = false;
    }
  }
  onMounted(async () => {
    try {
      rows.value = await listOverlays();
      const item = rows.value.find((r) => String(r.id) === route.query.overlay);
      if (item) await choose(String(item.id), route.query.scene);
    } catch (e) {
      error.value = errorText(e);
    } finally {
      loading.value = false;
    }
  });
</script>
<template>
  <StudioPanel title="Stream overlays">
    <fieldset class="grid min-w-0 gap-2 text-xs" :disabled="loading">
      <select aria-label="Overlay library" :disabled="disabled" :value="choice" @change="choose($event.target.value)">
        <option value="">{{ loading ? 'Loading overlays…' : 'No overlay' }}</option>
        <optgroup v-for="kit in [false, true]" :label="kit ? 'My kits' : 'Projects'">
          <option v-for="item in rows.filter((r) => r.kit === kit)" :value="item.id">{{ item.name }}</option>
        </optgroup>
      </select>
      <template v-if="project">
        <select v-model.number="idx" aria-label="Scene">
          <option v-for="(s, i) in project.scenes" :value="i">{{ s.name }}</option>
        </select>
        <template v-if="frames.length">
          <label v-for="role in ['Camera', 'Screen']">
            {{ role }}
            <select
              :value="role === 'Camera' ? camera : screen"
              @change="
                role === 'Camera' ? (camera = +$event.target.value) : (screen = +$event.target.value);
                show();
              "
            >
              <option :value="-1">Use studio layout</option>
              <option v-for="(l, i) in frames" :value="i">{{ i + 1 }} · {{ l.name }} {{ l.txt }}</option>
            </select>
          </label>
        </template>
        <p class="text-fg-muted">
          {{
            disabled
              ? 'Scene changes appear in the recording immediately.'
              : 'Included in the recording. Opaque artwork covers sources.'
          }}
        </p>
      </template>
      <p v-else-if="!loading && !rows.length && !error">Save a project in Overlay Creator to use it here.</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </fieldset>
  </StudioPanel>
</template>
<style scoped>
  select {
    display: block;
    width: 100%;
    min-width: 0;
    background: var(--canvas);
    border: 1px solid var(--line);
    border-radius: 7px;
    padding: 7px;
    color: var(--fg);
  }
</style>
