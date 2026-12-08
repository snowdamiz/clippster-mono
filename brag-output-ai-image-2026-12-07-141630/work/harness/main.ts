import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@fontsource-variable/inter';
import '@/style.css';
import '@/fonts.css';
import Film from './Film.vue';

document.documentElement.classList.add('dark');
document.body.classList.add('dark');
const app = createApp(Film);
app.use(createPinia());
app.mount('#film');
