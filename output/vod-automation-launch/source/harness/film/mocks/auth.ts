import { defineStore } from 'pinia';
export const useAuthStore = defineStore('auth', {
  state: () => ({ user: { id: 1, name: 'Demo Clipper', email: 'demo@example.com', is_admin: false, owned_organization_id: null, subscription_tier: 'pro', subscription_status: 'active', ai_editor_enabled: true, campaigns_enabled: true, subscription: { status: 'active', plan_name: 'pro', tier: 'pro' } } as any, token: 'fixture', isAuthenticated: true, loading: false, authProvider: 'email', email: 'demo@example.com', walletAddress: null }),
  actions: { async fetchUser() { return this.user; }, async logout() {}, async init() {}, async getOrganizations() { return { success: true, organizations: [] }; }, async checkAuth() { return true; } },
});
