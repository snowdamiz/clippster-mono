// FIXTURE stub for vue-router (harness only): the film switches views itself.
import { reactive } from 'vue';
const route = reactive({ query: { session: '1' } as Record<string, string>, path: '/ai-image/session' });
export const pushes: any[] = [];
(window as any).__routerPushes = pushes;
const router = {
  push: async (to: any) => { pushes.push(to); },
  replace: async (to: any) => { pushes.push(to); },
  back() {},
};
export function useRoute() { return route; }
export function useRouter() { return router; }
export const RouterLink = { name: 'RouterLink', render: () => null };
export default router;
