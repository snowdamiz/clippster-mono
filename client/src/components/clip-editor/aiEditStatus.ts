import type { CreatorSkillClipEdit } from '@clippster/shared-types';

export interface AiEditStatus {
  note: string;
  action: 'open' | 'start' | 'retry' | null;
  busy: boolean;
}

/** What Quick Edits says and offers for a clip's AI edit. */
export function aiEditStatus(edit: CreatorSkillClipEdit | null): AiEditStatus {
  if (!edit) {
    return {
      note: 'Not made for this clip. Turn on pre-editing with Clippster Skill when you detect clips.',
      action: null,
      busy: false,
    };
  }
  if (edit.status === 'failed') {
    return { note: edit.reviewItems[0] || 'The AI edit failed. Your raw clip is still available.', action: 'retry', busy: false };
  }
  if (edit.status === 'awaiting_approval') {
    return { note: 'Ready to start. Already included in your detection.', action: 'start', busy: false };
  }
  if (edit.edited?.path && edit.aiSessionId) {
    return { note: 'Ready. Edited by AI from your transcript and creator preferences.', action: 'open', busy: false };
  }
  return { note: 'The AI is editing this clip. You can use a template in the meantime.', action: null, busy: true };
}
