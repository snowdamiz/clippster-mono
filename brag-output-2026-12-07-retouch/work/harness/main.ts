// Film harness entry. Boots the REAL Clippster client pages (from ../src) with a
// Tauri IPC shim and a fixture backend. Nothing here ships with the product.
import { installTauriShim } from './tauri-shim';
installTauriShim();

import { createApp, nextTick } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';
import api from '@/services/api';
import { mockAdapter, HARNESS_USER } from './mock-api';
import { useAuthStore } from '@/stores/auth';
import { featureFlags } from '@/composables/featureFlagState';
import { vTooltip, setupGlobalTooltips } from '@/directives/tooltip';
import HarnessApp from './HarnessApp.vue';
import '@/style.css';
import '@/fonts.css';

api.defaults.adapter = mockAdapter;
localStorage.setItem('auth_token', 'harness-token');
localStorage.setItem('user', JSON.stringify(HARNESS_USER));
localStorage.setItem('has_selected_plan', '1');
localStorage.setItem('app_tour_completed', '1');

// Same paths / components / meta as src/router/index.ts (guards omitted: auth is stubbed)
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/ai-image' },
    {
      path: '/ai-image',
      component: () => import('@/layouts/DashboardLayout.vue'),
      children: [{ path: '', name: 'ai-image-home', component: () => import('@/pages/AIImageGenerator.vue') }],
    },
    {
      path: '/ai-image/thumbnail',
      name: 'ai-image-thumbnail',
      component: () => import('@/pages/AIThumbnailGenerator.vue'),
      meta: { noLayout: true },
    },
    {
      path: '/design-studio',
      name: 'design-studio',
      component: () => import('@/layouts/DashboardLayout.vue'),
      children: [{ path: '', name: 'design-studio-home', component: () => import('@/pages/ImageEditor.vue') }],
    },
    {
      path: '/design-studio/edit',
      name: 'design-studio-edit',
      component: () => import('@/pages/ImageEditor.vue'),
      meta: { noLayout: true },
    },
    { path: '/:pathMatch(.*)*', redirect: '/ai-image' },
  ],
});

const app = createApp(HarnessApp);
const pinia = createPinia();
app.directive('tooltip', vTooltip);
app.use(pinia);
const auth = useAuthStore();
auth.$patch({ isAuthenticated: true, token: 'harness-token', user: HARNESS_USER } as any);
featureFlags.isImageEditorEnabled.value = true;
app.use(router);
(window as any).__router = router;
(window as any).__pinia = pinia;
// App.vue runs these at boot before any page uses the DB
import('@/services/database/schema-healing').then(async (m) => {
  await m.healSchema();
  await m.healStaleProjectBranding().catch(() => {});
  (window as any).__schemaHealed = true;
  app.mount('#app');
});
nextTick(() => setupGlobalTooltips());
