import { describe, expect, it } from 'vitest';
import { canAccessAIVideo, canAccessCreatorTools } from './aiVideoAccess';
import { canAccessCampaigns, canAccessImageEditor } from './featureAccess';
import { canAccessTokend } from './tokendAccess';

describe('platform rollout access', () => {
  it('grants each feature globally without an individual account grant', () => {
    const user = { subscription: { tier: 'free' } };

    expect(canAccessImageEditor(user, true)).toBe(true);
    expect(canAccessTokend(user, true)).toBe(true);
    expect(canAccessCampaigns(user, true)).toBe(true);
  });

  it('preserves admin and individual access while rollout flags are disabled', () => {
    const paidUser = { subscription: { tier: 'creator' } };

    expect(canAccessImageEditor({ ...paidUser, ai_editor_enabled: true }, false)).toBe(true);
    expect(canAccessTokend({ ...paidUser, tokend_enabled: true }, false)).toBe(true);
    expect(canAccessCampaigns({ campaigns_enabled: true }, false)).toBe(true);
    expect(canAccessCampaigns({ is_admin: true }, false)).toBe(true);
  });

  it('denies ungranted users while rollout flags are disabled', () => {
    const user = { subscription: { tier: 'pro' } };

    expect(canAccessImageEditor(user, false)).toBe(false);
    expect(canAccessTokend(user, false)).toBe(false);
    expect(canAccessCampaigns(user, false)).toBe(false);
  });
});

it.each(['basic', 'starter', 'creator', 'pro'])(
  'gates %s separately from its credit balance',
  (tier) => {
    const subscription = { status: 'active', tier, end_date: '2099-01-01T00:00:00Z' };
    expect(canAccessAIVideo({ subscription })).toBe(true);
    expect(canAccessCreatorTools({ subscription })).toBe(['creator', 'pro'].includes(tier));
    expect(canAccessAIVideo({ subscription: { ...subscription, status: 'expired' } })).toBe(false);
    expect(canAccessAIVideo({ subscription: { ...subscription, end_date: '2000-01-01' } })).toBe(
      false
    );
  }
);

it('allows admins to use all creation tools without a subscription', () => {
  const admin = { is_admin: true };
  expect(canAccessAIVideo(admin)).toBe(true);
  expect(canAccessCreatorTools(admin)).toBe(true);
  expect(canAccessAIVideo({ subscription: { tier: 'free' } })).toBe(false);
  expect(canAccessCreatorTools({ subscription: { tier: 'free' } })).toBe(false);
});
