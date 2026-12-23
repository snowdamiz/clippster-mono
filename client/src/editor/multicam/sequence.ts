import type { TimelineTrack, VideoTrack, VideoElement, AudioTrack } from '../types/timeline';
import { buildVideoElement, buildUploadAudioElement } from '../lib/timeline/element-utils';

export interface Source {
  id: string;
  name: string;
  duration: number;
  offset: number;
}
export interface Angle extends Source {
  role: 'Speaker' | 'Wide' | 'Gameplay' | 'Reaction' | 'Facecam';
  priority: number;
  micId?: string;
}
export interface Sequence {
  angles: Angle[];
  master: Source | null;
  audioId: string;
  fps: number;
}
export interface Cut {
  time: number;
  id: string;
}
const uid = () => crypto.randomUUID();
export function bounds(s: Sequence) {
  const sources = s.master ? [...s.angles, s.master] : s.angles;
  if (
    sources.some(
      (a) => !Number.isFinite(a.offset) || !Number.isFinite(a.duration) || a.duration <= 0
    )
  )
    throw Error('Check camera offsets and durations.');
  if (
    s.angles.length < 2 ||
    s.angles.length > 16 ||
    new Set(s.angles.map((a) => a.id)).size !== s.angles.length
  )
    throw Error('Select 2–16 different cameras.');
  const origin = Math.max(...sources.map((a) => -a.offset));
  const duration =
    Math.floor((Math.min(...sources.map((a) => a.duration - a.offset)) - origin) * s.fps + 1e-7) /
    s.fps;
  if (!Number.isFinite(duration) || duration <= 0 || !(s.fps > 0))
    throw Error('No shared footage. Check source durations and offsets.');
  return { origin, duration };
}
export function sourceStart(s: Sequence, a: Source) {
  return bounds(s).origin + a.offset;
}
function shot(s: Sequence, id: string, start: number, end: number): VideoElement {
  const a = s.angles.find((a) => a.id === id);
  if (!a) throw Error('Camera is no longer available.');
  const trimStart = sourceStart(s, a) + start;
  return {
    ...buildVideoElement({ name: a.name, mediaId: id, startTime: start, duration: end - start }),
    id: uid(),
    trimStart,
    trimEnd: Math.max(0, a.duration - trimStart - (end - start)),
    muted: !!s.master,
  };
}
/** Keep user edits when the same timeline span remains available. */
export function canRetainShots(track: VideoTrack, s: Sequence) {
  if (!track.multicam || Math.abs(bounds(track.multicam).duration - bounds(s).duration) > 1e-6)
    return false;
  return track.elements.every(
    (el) =>
      el.type === 'video' &&
      s.angles.some((a) => a.id === el.mediaId) &&
      !el.reversed &&
      (!el.speed || el.speed === 1) &&
      el.startTime >= 0 &&
      el.startTime + el.duration <= bounds(s).duration + 1e-6
  );
}
export function buildSequence(tracks: TimelineTrack[], s: Sequence, cuts?: Cut[]): TimelineTrack[] {
  const { duration } = bounds(s);
  const old = tracks.find((t): t is VideoTrack => t.type === 'video' && !!t.multicam);
  const main = old ?? tracks.find((t): t is VideoTrack => t.type === 'video' && t.isMain);
  if (!old && tracks.some((t) => t.elements.length))
    throw Error('Start in an empty scene to keep existing edits intact.');
  const audio = tracks.find((t) => t.id === old?.multicam?.audioId);
  if (main?.locked || audio?.locked) throw Error('Unlock the multicam tracks first.');
  if (main?.elements.some((e) => e.locked) || audio?.elements.some((e) => e.locked))
    throw Error('Unlock the clips first.');
  if (audio && audio.elements.length > 1)
    throw Error('Move additional master audio edits to another track first.');
  const result = tracks.filter((t) => t !== main && t !== audio);
  const retain = old && !cuts && canRetainShots(old, s);
  const decisions = cuts ?? [{ time: 0, id: s.angles[0].id }];
  if (decisions[0]?.time !== 0) throw Error('Cuts must start at zero.');
  const elements = retain
    ? old.elements.map((el) => {
        const next = shot(s, el.mediaId, el.startTime, el.startTime + el.duration);
        return { ...el, trimStart: next.trimStart, trimEnd: next.trimEnd, muted: next.muted };
      })
    : decisions.map(({ time, id }, i) => {
        const end = decisions[i + 1]?.time ?? duration;
        if (!(time < end && end <= duration)) throw Error('Invalid cut positions.');
        return shot(s, id, time, end);
      });
  const video: VideoTrack = {
    type: 'video',
    isMain: true,
    hidden: false,
    muted: false,
    ...main,
    id: main?.id ?? uid(),
    name: 'Multicam',
    multicam: structuredClone(s),
    elements,
  };
  result.splice(main ? tracks.indexOf(main) : 0, 0, video);
  if (s.master) {
    const a = s.master,
      trimStart = sourceStart(s, a);
    if (
      audio &&
      old?.multicam?.master?.id === a.id &&
      Math.abs(sourceStart(old.multicam, old.multicam.master) - trimStart) < 1e-6 &&
      Math.abs(bounds(old.multicam).duration - duration) < 1e-6
    ) {
      result.splice(tracks.indexOf(audio), 0, audio);
      return result;
    }
    const mix: AudioTrack = {
      id: s.audioId,
      name: 'Master',
      type: 'audio',
      muted: false,
      elements: [
        {
          ...buildUploadAudioElement({ mediaId: a.id, name: a.name, startTime: 0, duration }),
          trimStart,
          trimEnd: Math.max(0, a.duration - duration - trimStart),
          id: uid(),
        },
      ],
    };
    result.push(mix);
  }
  return result;
}
export function switchAngle(
  track: VideoTrack,
  time: number,
  id: string,
  replace = false
): VideoTrack {
  const s = track.multicam;
  if (!s || track.locked) throw Error('Create or unlock a sequence first.');
  const frame = Math.round(time * s.fps) / s.fps;
  const el = track.elements.find(
    (e) => e.startTime <= frame + 1e-7 && e.startTime + e.duration > frame + 1e-7
  );
  if (!el || el.type !== 'video') throw Error('Position the playhead inside a camera clip.');
  if (el.mediaId === id) return track;
  if (el.locked || el.linkedElementId)
    throw Error('Unlock or unlink this shot before changing cameras.');
  const end = el.startTime + el.duration;
  const start = replace || frame - el.startTime < 1e-7 ? el.startTime : frame;
  if (end > bounds(s).duration + 1e-6 || (el.speed && el.speed !== 1))
    throw Error('Switch angles before retiming the clip.');
  const next = shot(s, id, start, end);
  const right = {
    ...el,
    id: start === el.startTime ? el.id : next.id,
    name: next.name,
    mediaId: id,
    startTime: start,
    duration: end - start,
    trimStart: next.trimStart,
    trimEnd: next.trimEnd,
  };
  const elements = track.elements.slice();
  elements.splice(
    elements.indexOf(el),
    1,
    ...(start > el.startTime
      ? [{ ...el, duration: start - el.startTime, trimEnd: el.trimEnd + end - start }]
      : []),
    right
  );
  return { ...track, elements };
}
