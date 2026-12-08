import type { ScreenActivity, ScreenEvent } from '../runtime/workspace';

/** Most events a recording contributes to the brief; read_screen_activity gives the rest. */
export const MAX_BRIEF_EVENTS = 120;
/** Longest window read_screen_activity returns at once. */
export const MAX_SCREEN_WINDOW = 120;
const PRIORITY: Record<ScreenEvent['type'], number> = { click: 0, typing: 1, screen: 2, scroll: 3, idle: 4, change: 5 };

/** Worth telling the AI about: a screen recording with something happening in it. */
export function isUsefulScreenActivity(activity: ScreenActivity | null | undefined): activity is ScreenActivity {
  if (!activity?.screen) return false;
  const counts = activity.counts ?? {};
  return (counts.click ?? 0) + (counts.typing ?? 0) + (counts.scroll ?? 0) > 0;
}

const eventTime = (event: ScreenEvent) => ('time' in event ? event.time : event.start);

/** The brief's compact view of one recording: counts plus the most useful events, in time order. */
export function screenBrief(activity: ScreenActivity) {
  const ranked = [...activity.events].sort((a, b) => PRIORITY[a.type] - PRIORITY[b.type] || eventTime(a) - eventTime(b));
  const events = ranked.slice(0, MAX_BRIEF_EVENTS).sort((a, b) => eventTime(a) - eventTime(b));
  return {
    duration: activity.duration,
    counts: activity.counts,
    events,
    ...(activity.events.length > events.length && {
      more: `${activity.events.length - events.length} smaller events left out; read_screen_activity has them all.`,
    }),
  };
}

/** Everything that happens between `start` and `end`, with the pointer path sampled every 0.25 s. */
export function screenWindow(activity: ScreenActivity, start: number, end: number) {
  const overlaps = (event: ScreenEvent) =>
    'time' in event ? event.time >= start && event.time <= end : event.end >= start && event.start <= end;
  return {
    events: activity.events.filter(overlaps),
    cursor: activity.cursor.filter((sample) => sample.time >= start && sample.time <= end),
  };
}
