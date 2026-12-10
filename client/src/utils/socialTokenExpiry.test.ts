import { describe, expect, it } from 'vitest';
import { socialConnectionNeedsReconnect, isProviderManagedConnection } from '@clippster/api-client';
import { getSocialTokenAttentionList, isTokenExpiredForAccount } from './socialTokenExpiry';

describe('provider-managed connection health', () => {
  for (const platform of ['instagram', 'x', 'twitter', 'tiktok', 'youtube']) {
    const account = {
      id: 1, platform, is_active: true, provider_status: 'connected',
      token_expires_at: '2020-01-01T00:00:00Z',
    };

    it(`${platform} stays connected after access-token expiry`, () => {
      expect(socialConnectionNeedsReconnect(account)).toBe(false);
      expect(isTokenExpiredForAccount(account)).toBe(false);
      expect(getSocialTokenAttentionList([account])).toEqual([]);
    });

    it(`${platform} requires reconnect when the provider disconnects it`, () => {
      const disconnected = { ...account, provider_status: 'disconnected' };
      expect(socialConnectionNeedsReconnect(disconnected)).toBe(true);
      expect(getSocialTokenAttentionList([disconnected])[0]?.status).toBe('disconnected');
      expect(isTokenExpiredForAccount({ ...account, is_active: false })).toBe(true);
    });
  }

  it('preserves expiry checks for native providers', () => {
    const account = { id: 2, platform: 'tokend', provider: 'tokend', is_active: true,
      token_expires_at: '2020-01-01T00:00:00Z' };
    expect(socialConnectionNeedsReconnect(account)).toBe(true);
    expect(getSocialTokenAttentionList([account])[0]?.status).toBe('expired');
    expect(isProviderManagedConnection({ ...account, platform: 'instagram' })).toBe(false);
    expect(socialConnectionNeedsReconnect({ ...account, token_expires_at: 'invalid' })).toBe(false);
  });
});
