/* Mounts the real editor route shell: TitleBar + EditorLayout, real EditorCore. */
import '@/style.css';
import '@/fonts.css';
import { createApp, h } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import TitleBar from '@/components/TitleBar.vue';
import Toast from '@/components/Toast.vue';
import EditorLayout from '@/editor/components/EditorLayout.vue';
import { EditorCore } from '@/editor/core';
import { vTooltip } from '@/directives/tooltip';

const Shell = {
  render: () => h('div', { class: 'app-container' }, [
    h(TitleBar, { darkMode: true, platformOverride: 'windows' }),
    h('div', { style: 'position:fixed;inset:var(--titlebar-height) 0 0 0;overflow:hidden' }, [
      h(Toast), h('div', { class: 'opencut-editor h-full w-full overflow-hidden' }, [h(EditorLayout)]),
    ]),
  ]),
};
const app = createApp(Shell);
app.directive('tooltip', vTooltip);
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { render: () => null } }] });
await router.push('/editor'); // same path as production, so the title bar hides its duplicate buttons
app.use(createPinia()).use(router);
const editor = EditorCore.getInstance();
await editor.project.createNewProject({ name: 'After Hours' }).catch((e) => console.warn(e));
app.mount('#app');
Object.assign(window, { editor });
