export * from '@/services/clipperProfileApi?real';
import { MOMENT } from './services';
export async function listSocialAccounts() {
  return {
    success: true,
    social_accounts: [{
      id: MOMENT.account.id, platform: 'tiktok', platform_user_id: 'demo', username: MOMENT.account.username,
      display_name: MOMENT.account.display_name, profile_url: null, follower_count: 0, is_verified: false,
      is_active: true, inserted_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
    }],
  };
}
