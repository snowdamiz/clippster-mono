import { afterEach, describe, expect, it } from 'vitest';
import { guides, type TourStep } from '@clippster/app-tour';
import { featureFlags } from '@/composables/featureFlagState';
import { desktopGuides } from './access';

const permissions = {
  isRestricted: false,
  allowAi: true,
  allowClipperProfile: true,
  allowAssetUploads: true,
  allowCustomPrompts: true,
  allowPersonalSocial: true,
};
const account = (tier: string) => ({
  has_selected_plan: true,
  subscription: { tier, status: 'active', end_date: '2099-01-01T00:00:00Z' },
});

afterEach(() => {
  featureFlags.isCampaignsEnabled.value = false;
  featureFlags.isImageEditorEnabled.value = false;
});

describe('practice catalog', () => {
  it.each(['free', 'basic', 'starter', 'creator', 'pro'])('checks each entitlement for %s', (tier) => {
    featureFlags.isCampaignsEnabled.value = true;
    const list = desktopGuides(account(tier), permissions, true, true);
    expect(list.has('ai_video')).toBe(tier !== 'free');
    const hasCreatorTools = ['creator', 'pro'].includes(tier);
    expect(list.has('ai_image')).toBe(hasCreatorTools);
    expect(list.has('thumbnail')).toBe(false);
    expect(list.has('page_image_editor')).toBe(false);
    for (const name of Object.keys(guides).filter((key) => key.startsWith('overlay_'))) {
      expect(list.has(name as keyof typeof guides)).toBe(hasCreatorTools);
    }
    expect(list.has('campaigns')).toBe(['creator', 'pro'].includes(tier));
    expect(list.has('detection')).toBe(tier !== 'basic');
    expect(list.has('recording')).toBe(true);
    expect(list.has('landing_org')).toBe(false);
    expect(list.has('team_shortcuts')).toBe(false);
    if (tier === 'basic') {
      expect(list.get('page_projects')?.map((step) => step.target)).toEqual([
        'tour-mock-project',
        'tour-mock-preedit',
      ]);
      expect(list.get('page_live_clip')?.length).toBe(3);
    }
  });

  it('checks subscription validity, rollout and conflict independently', () => {
    const user = account('creator');
    user.subscription.status = 'cancelled';
    featureFlags.isImageEditorEnabled.value = true;
    const list = desktopGuides(user, permissions, false, false);
    expect(list.has('thumbnail')).toBe(true);
    expect(list.has('overlay_first')).toBe(true);
    expect(list.has('overlay_conflict')).toBe(false);
    expect(list.has('campaigns')).toBe(false);
    expect(list.has('page_live_clip')).toBe(false);
    user.subscription.end_date = '2020-01-01';
    const expired = desktopGuides(user, permissions, true, true);
    expect(expired.has('ai_image')).toBe(false);
    expect(expired.has('ai_video')).toBe(false);
    expect(expired.has('overlay_first')).toBe(false);
    expect(expired.has('page_image_editor')).toBe(true);
    expect(desktopGuides(null, permissions, true, false).size).toBe(0);
  });

  it('applies organization restrictions to individual steps and whole guides', () => {
    const list = desktopGuides(
      { created_by_organization_id: 1 },
      {
        isRestricted: true,
        allowAi: false,
        allowClipperProfile: false,
        allowAssetUploads: false,
        allowCustomPrompts: false,
        allowPersonalSocial: false,
      },
      true,
      false
    );
    expect(list.get('audio')).toHaveLength(2);
    for (const id of [
      'page_creators',
      'automation',
      'publish',
      'prompts',
      'clipper_profile',
      'detection',
      'overlay_ai',
    ] as const)
      expect(list.has(id)).toBe(false);
  });

  it('has a real practice asset and a valid hotspot for every desktop step', () => {
    const files = import.meta.glob('./practice/*.jpg');
    for (const [name, guide] of Object.entries(guides)) {
      const steps: TourStep[] = guide.steps;
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
      for (const step of steps) {
        if (['landing_org', 'team_shortcuts'].includes(name)) {
          expect(step.target).toBeTruthy();
          continue;
        }
        expect(files['./practice/' + step.scene + '.jpg']).toBeDefined();
        const [x, y, w, h] = step.box!;
        expect(w > 0 && h > 0 && x < 1360 && y < 860 && x + w > 0 && y + h > 0, step.id).toBe(true);
      }
    }
  });
});
