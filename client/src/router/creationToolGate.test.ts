import { afterEach, expect, it, vi } from 'vitest';
import router from './index';
import { showGate } from '@/composables/useSubscriptionGate';

const user = vi.hoisted(() => ({ is_admin: false }));
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ user, isAuthenticated: true }) }));
vi.mock('@/composables/useSubscription', () => ({}));
vi.mock('@/composables/useFeatureFlags', () => ({}));
vi.mock('@/composables/useSubscriptionGate', () => ({ showGate: vi.fn() }));
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>();
  return { ...actual, createWebHistory: actual.createMemoryHistory };
});

// Stop after access checks, before loading the desktop views.
const allowed = vi.fn(() => false);
router.beforeEach(allowed);
afterEach(() => {
  user.is_admin = false;
  vi.clearAllMocks();
});

it.each([
  ['/ai-video', 'AI Video Editor', 'basic'],
  ['/ai-video/session', 'AI Video Editor', 'basic'],
  ['/ai-image', 'AI Image Creator', 'creator'],
  ['/ai-image/session', 'AI Image Creator', 'creator'],
  ['/overlay-creator', 'Overlay Creator', 'creator'],
  ['/overlay-creator/edit/1', 'Overlay Creator', 'creator'],
])('gates %s in place for free users and lets admins through', async (path, name, tier) => {
  await router.push(path);
  expect(showGate).toHaveBeenCalledWith(`Open ${name}`, expect.any(String), tier);
  expect(allowed).not.toHaveBeenCalled();

  user.is_admin = true;
  await router.push(path);
  expect(allowed).toHaveBeenCalledOnce();
  expect(showGate).toHaveBeenCalledOnce();
});
