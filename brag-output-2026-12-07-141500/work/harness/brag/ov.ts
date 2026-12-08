import { reactive } from 'vue';
export const ov: any = reactive({
  scrim: 0, sideScrim: 0, headline: 0, heroMeta: 0,
  hero: { x: 0, y: 0, w: 0, h: 0, r: 16, o: 0 },
  side: [] as any[], pills: [] as any[], toasts: [] as any[], end: 0,
  cursor: { x: 0, y: 0, o: 0, down: false }, ripple: { x: 0, y: 0, r: 0, o: 0 },
});
