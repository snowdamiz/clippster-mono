<script setup>
  import { computed, ref, onMounted } from 'vue';
  import { useRouter } from 'vue-router';
  import { Layers, Plus, Trash2 } from 'lucide-vue-next';
  import PageLayout from '@/components/PageLayout.vue';
  import ProjectGrid from '@/components/create/ProjectGrid.vue';
  import { Button } from '@/components/ui/button';
  import { SearchField } from '@/components/ui/search-field';
  import { confirmDialog, promptDialog } from '@/composables/useDialogs';
  import { listOverlays, newProject, deleteOverlay, errorText } from './library';

  const router = useRouter();
  const projects = ref([]),
    query = ref(''),
    busy = ref(false),
    error = ref('');
  const filtered = computed(() =>
    projects.value.filter((p) => p.name.toLowerCase().includes(query.value.trim().toLowerCase()))
  );
  async function run(task) {
    busy.value = true;
    error.value = '';
    try {
      await task();
    } catch (e) {
      error.value = errorText(e);
    } finally {
      busy.value = false;
    }
  }
  function refresh() {
    return run(async () => (projects.value = (await listOverlays()).filter((p) => !p.kit)));
  }
  function open(id) {
    return router.push({ name: 'overlay-editor', params: { id } });
  }
  async function create() {
    const name = await promptDialog({
      title: 'New overlay project',
      label: 'Project name',
      placeholder: 'Enter project name',
      confirmText: 'Create project',
    });
    if (!name?.trim()) return;
    await run(async () => open((await newProject(name.trim())).id));
  }
  async function remove(p) {
    if (
      await confirmDialog({
        title: 'Delete overlay project?',
        message: p.name,
        variant: 'destructive',
        confirmText: 'Delete',
      })
    )
      await run(async () => {
        await deleteOverlay(p.id);
        projects.value = projects.value.filter((v) => v.id !== p.id);
      });
  }
  onMounted(refresh);
</script>
<template>
  <PageLayout
    title="Overlay Creator"
    description="Create and manage stream overlays"
    :icon="Layers"
    :show-header="true"
  >
    <template #actions>
      <Button :disabled="busy" @click="create">
        <Plus />
        New project
      </Button>
    </template>
    <template v-if="projects.length" #toolbar>
      <SearchField v-model="query" class="max-w-64" placeholder="Search projects…" />
    </template>
    <p v-if="error" class="text-danger">
      {{ error }}
      <Button variant="outline" @click="refresh">Retry</Button>
    </p>
    <ProjectGrid
      v-if="filtered.length || busy"
      :items="filtered"
      :loading="busy"
      :item-key="(p) => p.id"
      :group-date="(p) => p.updated_at"
    >
      <template #tile="{ item }">
        <div class="overflow-hidden rounded-xl bg-surface border border-line hover:border-brand">
          <button class="w-full" @click="open(item.id)">
            <img
              class="w-full aspect-video object-contain bg-canvas"
              v-if="item.thumbnail"
              :src="item.thumbnail"
              :alt="item.name"
            />
            <div v-else class="aspect-video grid place-items-center"><Layers /></div>
          </button>
          <div class="flex gap-2 p-3 items-center">
            <button class="flex-1 truncate text-left text-sm font-medium" @click="open(item.id)">
              {{ item.name }}
            </button>
            <Button variant="ghost" size="icon-sm" title="Delete project" @click="remove(item)"><Trash2 /></Button>
          </div>
        </div>
      </template>
    </ProjectGrid>
    <div v-else-if="!error" class="flex flex-col items-center gap-4 py-20 text-fg-muted">
      <Layers :size="36" />
      {{ query ? 'No matching projects' : 'No overlay projects yet' }}
      <Button v-if="!query" variant="secondary" @click="create">New project</Button>
    </div>
  </PageLayout>
</template>
