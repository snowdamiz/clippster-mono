import { computed, ref } from 'vue';
import { guides, TOUR_VERSION, type TourId } from '@clippster/app-tour';
import { useUserPreferencesStore } from '@/stores/userPreferences';
import { useAuthStore } from '@/stores/auth';
import { usePermissionsStore } from '@/stores/permissions';
import { useFeatureFlags } from '@/composables/useFeatureFlags';
import { desktopGuides } from '@/components/tour/access';

const active = ref<TourId | null>(null);
const index = ref(0);
const conflict = ref(false);
const accessRevision = ref(0);
const followUps: Partial<Record<TourId, [TourId, string]>> = {
  desktop_sidebar: ['manual_clip', 'Try a cut →'],
  manual_clip: ['build', 'Build a video →'],
  overlay_first: ['overlay_studio', 'Try Studio →'],
};

export function useTourFlags() {
  const { catalog } = useAppTour();
  return {
    forceSidebarExpanded: computed(() => active.value === 'desktop_sidebar'),
    mockAutoActive: computed(() =>
      catalog.value.get('page_live_clip')?.some((step) => step.target === 'tour-mock-auto')
    ),
    mockStreamerActive: computed(() => active.value === 'page_live_clip'),
    mockProjectActive: computed(() => active.value === 'page_projects'),
  };
}

export function useAppTour() {
  const prefs = useUserPreferencesStore();
  const auth = useAuthStore();
  const permissions = usePermissionsStore();
  const { isLiveClipEnabled } = useFeatureFlags();
  function available() {
    const user = auth.isAuthenticated && !permissions.loading && !permissions.error ? auth.user : null;
    return desktopGuides(user, permissions, isLiveClipEnabled.value, conflict.value);
  }
  const catalog = computed(() => {
    // The subscription end date can pass without a change to the user object.
    void accessRevision.value;
    return available();
  });
  const tourRestartOptions = computed(() =>
    Array.from(catalog.value, ([id, steps]) => ({
      id,
      label: guides[id].name,
      desc: steps[0].title + ' · ' + steps.length + (steps.length === 1 ? ' step' : ' steps'),
    }))
  );
  function close() {
    active.value = null;
    index.value = 0;
  }
  function restartTour(id: TourId) {
    if (!available().has(id)) return;
    active.value = id;
    index.value = 0;
  }
  function maybeStartPageTour(id: TourId) {
    const done = prefs.preferences.completed_tours;
    if (active.value || !prefs.syncedFromServer || done?.[id]) return;
    if (id !== 'desktop_sidebar' && !done?.desktop_sidebar) return;
    restartTour(id);
  }
  async function maybeShowSidebarWelcome() {
    const id = auth.user?.id;
    const token = auth.getAuthToken();
    if (id && token && !prefs.syncedFromServer) await prefs.ensureSyncedFromServer(String(id), token);
    if (id === auth.user?.id) maybeStartPageTour('desktop_sidebar');
  }
  function finish(skip: boolean) {
    const id = active.value;
    close();
    const user = auth.user?.id;
    if (!id || !user || !available().has(id)) return;
    const completed = { ...prefs.preferences.completed_tours, [id]: new Date().toISOString().slice(0, 10) };
    const patch = { completed_tours: completed, tour_version_seen: TOUR_VERSION };
    const token = auth.getAuthToken();
    Object.assign(prefs.preferences, patch);
    if (token) void prefs.updatePreferences(patch, String(user), token);
    else
      void import('@/services/database/user-preferences')
        .then(({ saveLocalPreferences }) => saveLocalPreferences(String(user), patch))
        .catch((error) => console.warn('Could not save tutorial progress', error));
    const follow = followUps[id];
    if (!skip && follow) restartTour(follow[0]);
  }
  const frame = computed(() => {
    const id = active.value;
    if (!id) return;
    const steps = catalog.value.get(id);
    const step = steps?.[index.value];
    if (!step || !steps) return;
    const follow = followUps[id];
    return {
      step,
      name: guides[id].name,
      current: index.value + 1,
      total: steps.length,
      nextLabel: follow && catalog.value.has(follow[0]) ? follow[1] : undefined,
      skip: () => finish(true),
      back: () => {
        if (index.value) index.value--;
      },
      next: () => {
        if (!available().has(id)) close();
        else if (index.value + 1 === steps.length) finish(false);
        else index.value++;
      },
    };
  });
  return {
    restartTour,
    tourRestartOptions,
    maybeStartPageTour,
    maybeShowSidebarWelcome,
    frame,
    close,
    conflict,
    accessRevision,
    active,
    catalog,
  };
}
