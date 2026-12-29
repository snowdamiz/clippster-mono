import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import { useAppTour } from '@/composables/useAppTour';

const user = reactive({
  id: 21,
  has_selected_plan: true,
  subscription: { tier: 'creator', status: 'active', end_date: '2099-01-01' },
});
const preferences = reactive({ completed_tours: {} as Record<string, string> });
const updatePreferences = vi.fn();
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user, isAuthenticated: true, getAuthToken: () => 'token' }),
}));
vi.mock('@/stores/permissions', () => ({
  usePermissionsStore: () => ({ isRestricted: false }),
}));
vi.mock('@/stores/userPreferences', () => ({
  useUserPreferencesStore: () => ({ preferences, syncedFromServer: true, updatePreferences }),
}));
vi.mock('@/composables/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isLiveClipEnabled: ref(true) }),
}));

describe('tutorial session', () => {
  beforeEach(() => {
    useAppTour().close();
    preferences.completed_tours = {};
    user.subscription.tier = 'creator';
    updatePreferences.mockClear();
  });

  it('rechecks access on replay and while a lesson is running', () => {
    const tour = useAppTour();
    tour.restartTour('overlay_first');
    expect(tour.frame.value?.total).toBe(7);
    user.subscription.tier = 'pro';
    expect(tour.frame.value?.total).toBe(7);
    expect(tour.tourRestartOptions.value.some((option) => option.id === 'overlay_first')).toBe(true);
    user.subscription.tier = 'starter';
    expect(tour.frame.value).toBeUndefined();
    expect(tour.tourRestartOptions.value.some((option) => option.id.startsWith('overlay_'))).toBe(false);
    tour.close();
    for (const id of ['overlay_first', 'ai_image', 'team_shortcuts', 'thumbnail'] as const) {
      tour.restartTour(id);
      expect(tour.active.value).toBeNull();
    }
    expect(updatePreferences).not.toHaveBeenCalled();
  });

  it('supports practice follow-ups, Back, Skip and explicit replay without erasing progress', () => {
    const tour = useAppTour();
    tour.maybeStartPageTour('desktop_sidebar');
    tour.frame.value!.next();
    tour.frame.value!.back();
    expect(tour.frame.value?.current).toBe(1);
    for (let i = 0; i < 4; i++) tour.frame.value!.next();
    expect(tour.active.value).toBe('manual_clip');
    tour.frame.value!.skip();
    expect(tour.active.value).toBeNull();
    tour.maybeStartPageTour('manual_clip');
    expect(tour.active.value).toBeNull();
    tour.restartTour('manual_clip');
    expect(tour.frame.value?.current).toBe(1);
    expect(Object.keys(preferences.completed_tours)).toEqual(['desktop_sidebar', 'manual_clip']);
    expect(updatePreferences).toHaveBeenCalledTimes(2);
  });
});
