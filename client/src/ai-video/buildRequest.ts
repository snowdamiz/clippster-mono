/** The words a build run sends as the user's request. */
export const BUILD_PLAN_REQUEST = 'Build this video.';
export const BUILD_CHAT_REQUEST = 'Build it from what we talked about.';
export const BUILD_MATCH_REQUEST = 'Make all these clips into one to match this video.';
export const BUILD_EXAMPLE_REQUEST = 'Make a video like this example.';
export const BUILD_CLIPS_REQUEST = 'Make one video from my clips.';
/** Same cap the planning chat uses for one message. */
export const MAX_TYPED_REQUEST_CHARS = 2000;

export interface BuildRequestState {
  hasPlan: boolean;
  hasPlanChat: boolean;
  hasExample: boolean;
  hasClips: boolean;
  /** What the user typed in the composer but didn't send. */
  typed: string;
}

/**
 * Words the user typed but didn't send are never dropped: on their own they are the request, and
 * after a planning chat they ride along as a last instruction.
 */
export function buildRequestText({ hasPlan, hasPlanChat, hasExample, hasClips, typed }: BuildRequestState): string {
  const extra = typed.trim().slice(0, MAX_TYPED_REQUEST_CHARS);
  if (hasPlan || hasPlanChat) {
    const base = hasPlan ? BUILD_PLAN_REQUEST : BUILD_CHAT_REQUEST;
    return extra ? `${base} Also: ${extra}` : base;
  }
  if (extra) return extra;
  if (hasExample) return hasClips ? BUILD_MATCH_REQUEST : BUILD_EXAMPLE_REQUEST;
  return BUILD_CLIPS_REQUEST;
}
