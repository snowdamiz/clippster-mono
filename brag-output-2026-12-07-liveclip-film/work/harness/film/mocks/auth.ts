import { defineStore } from 'pinia';
// Fixture auth store: a signed-in personal (non-org) demo user.
export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: { id: 1, username: 'demo', display_name: 'Demo Clipper', is_admin: false, owned_organization_id: null,
      subscription_status: 'active', subscription: { status: 'active' } } as any,
    token: 'fixture',
    isAuthenticated: true,
    loading: false,
  }),
  getters: { isLoggedIn: (s) => !!s.user },
  actions: { async fetchUser() { return this.user; }, async logout() {}, async init() {} },
});
