import type { CreatorSkillClipEdit } from '@clippster/shared-types';
import { describe, expect, it } from 'vitest';
import { aiEditStatus } from './aiEditStatus';

const edit = (patch: Partial<CreatorSkillClipEdit>) =>
  ({ clipId: 'clip', status: 'queued', selectedVersion: 'raw', reviewItems: [], ...patch }) as CreatorSkillClipEdit;

describe('aiEditStatus', () => {
  it('offers nothing to press when the clip was detected without an AI edit', () => {
    expect(aiEditStatus(null)).toMatchObject({ action: null, busy: false });
  });

  it('matches the action to the state of the edit', () => {
    expect(aiEditStatus(edit({ status: 'awaiting_approval' })).action).toBe('start');
    expect(aiEditStatus(edit({ status: 'editing' }))).toMatchObject({ action: null, busy: true });
    expect(aiEditStatus(edit({ status: 'failed', reviewItems: ['No speech found'] }))).toMatchObject({
      action: 'retry',
      note: 'No speech found',
    });
  });

  it('opens a finished edit only once its AI session is known', () => {
    const edited = { path: 'C:/edit.mp4' } as CreatorSkillClipEdit['edited'];
    expect(aiEditStatus(edit({ status: 'needs_review', edited, aiSessionId: 4 })).action).toBe('open');
    expect(aiEditStatus(edit({ status: 'needs_review', edited })).action).toBeNull();
  });
});
