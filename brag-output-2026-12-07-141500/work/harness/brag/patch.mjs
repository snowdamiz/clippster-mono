// Copies the real Clippster SFCs verbatim and appends a small sync block so the
// film timeline can set their *internal* state each frame. Templates, styles and
// all helper logic stay the project's own.
import fs from 'node:fs';
const src = new URL('../src/', import.meta.url);
const out = new URL('./patched/', import.meta.url);

function patch(rel, name, sync, extraReplace = []) {
  let s = fs.readFileSync(new URL(rel, src), 'utf8');
  for (const [a, b] of extraReplace) {
    if (!s.includes(a)) throw new Error(`${name}: missing "${a}"`);
    s = s.replace(a, b);
  }
  const marker = '</script>';
  const i = s.indexOf(marker);
  s = s.slice(0, i) + `\n// ---- brag film sync (harness only) ----\nimport { watchEffect as __we } from 'vue';\nconst __film = (window as any).__film;\n__we(() => { void __film.frame;\n${sync}\n});\n` + s.slice(i);
  fs.writeFileSync(new URL(name, out), s);
}

patch('pages/ContentCalendar.vue', 'ContentCalendar.vue', `
  loaded.value = true; error.value = null;
  currentDate.value = new Date(2026, 11, 7, 14, 5);
  viewMode.value = __film.viewMode;
  showClipsSidebar.value = __film.showSidebar;
  scheduledPosts.value = __film.posts;
  selectedDay.value = __film.selectedDay ? new Date(__film.selectedDay) : null;
  dragOverDay.value = __film.dragOverDay ? new Date(__film.dragOverDay) : null;
  scheduleDialogData.value = __film.dialogData ? { ...__film.dialogData, selectedDate: new Date(__film.dialogData.selectedDate) } : null;
  scheduleDialogOpen.value = __film.dialogOpen;
`, [["import ScheduleClipDialog from '@/components/calendar/ScheduleClipDialog.vue';", "import ScheduleClipDialog from './ScheduleClipDialog.vue';"],
    ["import ClipsSidebar from '@/components/calendar/ClipsSidebar.vue';", "import ClipsSidebar from './ClipsSidebar.vue';"]]);

patch('components/calendar/ScheduleClipDialog.vue', 'ScheduleClipDialog.vue', `
  const d = __film.d;
  selectedPlatforms.value = [...d.platforms];
  sameTimeForAll.value = d.same;
  globalTime.value = d.globalTime;
  platformTimes.value = { ...d.times };
  platformAccounts.value = { ...d.accounts };
  caption.value = d.caption;
  scheduling.value = d.scheduling;
  successCount.value = d.success;
`);

patch('components/calendar/ClipsSidebar.vue', 'ClipsSidebar.vue', `
  const dr = __film.drag;
  if (dr && allBuilds.value.length) {
    draggingEntry.value = allBuilds.value[0];
    draggingBuildId.value = allBuilds.value[0].build.id;
    dragPosition.value = { x: dr.x, y: dr.y };
  } else { draggingEntry.value = null; draggingBuildId.value = null; }
`);
console.log('patched');
