<script setup lang="ts">
  import { reactive, ref, computed } from 'vue';
  import TitleBar from '@/components/TitleBar.vue';
  import DashboardSidebar from '@/components/DashboardSidebar.vue';
  import CreatorProfilesView from '@/components/CreatorProfilesView.vue';
  import VodAutomation from '@/components/creators/VodAutomation.vue';
  import ProjectWorkspaceDialog from '@/components/ProjectWorkspaceDialog.vue';
  import DownloadCard from '@/components/DownloadCard.vue';
  import { automations } from '@/services/vodAutomation';
  import { CREATORS, PROJECT, VOD } from './fixtures';
  defineProps<{ view: string }>();
  const noop = () => {};
  const live = (c: any) => ({ enabled: true, monitored: false, statusLabel: '', checking: false, isLive: false, persistentRecord: false, persistentAutoDetect: false, canWatch: false, autoDvr: false });
  const model = reactive({
    creators: CREATORS, filteredCreators: CREATORS, campaigns: [], organizationProfiles: [], personalProfiles: CREATORS, studioProfiles: [], globalProfiles: [], userProfiles: CREATORS, isLiveClipEnabled: true, hasMonitorableLink: () => true, isCreatorMonitored: () => false, isCreatorCheckingLive: () => false, isCreatorLive: () => false, getCreatorStatusLabel: () => '', isCreatorPersistentRecord: () => false, isCreatorPersistentAutoDetect: () => false, canWatchCreator: () => false, isCreatorAutoDvrEnabled: () => false, personalStudioProfiles: [],
    activeTab: 'streamer', searchQuery: '', loading: false, authStore: { isAuthenticated: true }, syncingPersonal: false, syncPersonalLabel: '',
    liveCreatorsCount: 0, monitoringCreatorsCount: 0, getCreatorProfileImage: (c: any) => c.profile_image_path, getCardLiveState: live, isCampaignExpanded: () => false,
    syncPersonalToCloud: noop, openCreateDialog: noop, toggleCampaignExpansion: noop, viewCreatorVods: noop, openDownloadDialog: noop, openEditDialog: noop, openPostSubmitDialog: noop,
    toggleCreatorAutoDvr: noop, toggleProfileDisabled: noop, confirmDeleteCreator: noop, onCreatorRecordClick: noop, onCreatorAutoDetectClick: noop, stopCreatorMonitoring: noop, watchCreator: noop,
  } as any);
  (window as any).__enable = (rule: any) => { automations.value['c1'] = { rule, paused: false, seen: [], downloaded: [] } as any; };
  const open = ref(false); setTimeout(() => (open.value = true), 600);
</script>
<template>
  <div class="app-container">
    <TitleBar :dark-mode="true" platform-override="windows" />
    <div class="main-content" style="position:fixed;inset:var(--titlebar-height) 0 0 0;overflow:hidden">
      <div class="dashboard flex h-full min-h-0 bg-canvas">
        <DashboardSidebar />
        <main class="dashboard-panel relative mb-[var(--panel-inset)] mr-[var(--panel-inset)] flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line-subtle bg-panel">
          <div class="min-h-0 flex-1">
            <CreatorProfilesView v-if="view === 'creators'" :model="model">
              <template #automation="{ creator }"><VodAutomation v-if="!creator.disabled && creator.platform_links.length" :creator="creator" /></template>
            </CreatorProfilesView>
          </div>
        </main>
      </div>
      <div v-if="view === 'download'" id="dl" style="position:fixed;left:40px;top:80px;width:290px"><DownloadCard :download="{ id: 'd', title: VOD, progress: { progress: 36, current_time: 10368, total_time: 28800, status: 'Downloading' } }" /></div>
      <ProjectWorkspaceDialog v-if="view === 'project'" v-model="open" :project="PROJECT" />
    </div>
  </div>
</template>
