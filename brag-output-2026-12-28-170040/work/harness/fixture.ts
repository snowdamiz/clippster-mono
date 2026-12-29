// Demo fixture: one fictional speedrun ("Lantern Tide"), three clips from the same run. Not a real AI response.
export const MEDIA = [
  { name: 'Run start', path: 'D:\\Demo\\start.mp4', duration: 10, hash: 'demo-start-01', thumb: 'start.jpg' },
  { name: 'Near miss', path: 'D:\\Demo\\miss.mp4', duration: 12, hash: 'demo-miss-01', thumb: 'miss.jpg' },
  { name: 'Last gate', path: 'D:\\Demo\\finish.mp4', duration: 14, hash: 'demo-finish-01', thumb: 'finish.jpg' },
];
export const TITLE_LONG = 'How one lantern beat a ten minute clock with no time to spare';
export const TITLE_SHORT = 'BEAT THE CLOCK';
const near = { seconds: 8, kind: 'footage', what: 'The missed ledge, and the save.', media: ['m2'] };
const start = { seconds: 7, kind: 'footage', what: 'The run begins, with a title.', media: ['m1'] };
const sprint = { seconds: 6, kind: 'footage', what: 'The sprint to the gate.', media: ['m3'] };
const gate = { seconds: 5, kind: 'footage', what: 'The finish. Timer stops at 9:58.4.', media: ['m3'] };
const end = { seconds: 4, kind: 'scene', what: 'End card with the final time.' };
const plan = (beats: any[]) => ({ title: 'Lantern Tide, under ten', seconds: 30, aspect: '16:9', beats });
export const PLAN1 = { message: "Here's a 30 second cut that opens on the near miss.", plan: plan([near, start, sprint, gate, end]) };
export const PLAN2 = { message: 'Moved. The finish now opens the video.', plan: plan([gate, start, near, sprint, end]) };
const shot = (id: string, mediaId: string | null, sourceIn: number, duration: number, description: string, extra: any = {}) => ({ id, mediaId, scene: null, sourceIn, duration, speed: 1, move: 'none', transitionIn: 'cut', refShot: null, description, alternates: [], ...extra });
const split = (id: string, start: number, duration: number, label: string, time: string, from: number, to: number) => ({ id, lane: 'graphics', start, duration, label: `Split: ${label}`, composition: 'compositions/split.html', variables: { label, time, from, to } });
export const DOC = (title: string) => ({
  title: 'Lantern Tide, under ten', format: { width: 1920, height: 1080, fps: 30 }, music: null, clipAudio: 1,
  style: { palette: { bg: '#071019', surface: '#0E1B26', text: '#FFFFFF', muted: '#B9C7D1', accent: '#FFB74D', accent2: '#6FD3FF' }, display: 'Bebas Neue', body: 'Montserrat', motion: 'snappy' },
  shots: [
    shot('s1', 'm3', 7.2, 5, 'Last gate, timer stops', { camera: [{ at: 0, x: .5, y: 0, zoom: 1 }, { at: 2.7, x: .5, y: 0, zoom: 1.04 }, { at: 2.95, x: .5, y: 0, zoom: 1.14, ease: 'snap' }, { at: 5, x: .5, y: 0, zoom: 1.18 }] }),
    shot('s2', 'm1', 1.4, 7, 'The run begins', { transitionIn: 'flash' }),
    shot('s3', 'm2', .6, 8, 'Missed ledge and the save', { marks: [{ type: 'callout', at: 2.95, duration: 1.5, x: .46, y: .5, text: 'NEAR MISS', side: 'top', color: '#FFB74D' }] }),
    shot('s4', 'm3', 1.2, 6, 'Sprint to the gate', { move: 'punch' }),
    { ...shot('s5', null, 0, 4, 'Final time', { transitionIn: 'dip' }), scene: { composition: 'compositions/end-card.html', label: 'End card', variables: { headline: '9:58.4' } } },
  ],
  overlays: [
    split('split-start', 5, 7, 'START', '0:00.0', 0, .05),
    { id: 'title', lane: 'text', start: 5.4, duration: 4.6, label: title, composition: 'compositions/title.html', variables: { text: title } },
    split('split-miss', 15.6, 4.4, 'NEAR MISS', '6:47.0', .66, .7), split('split-gate', 20, 6, 'LAST GATE', '9:58.4', .93, 1),
  ],
});
