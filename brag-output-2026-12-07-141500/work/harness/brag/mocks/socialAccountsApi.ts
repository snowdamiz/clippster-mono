import { ORG_ACCOUNTS } from './fixtures';
export type SocialAccount = any;
export const listSocialAccounts = async () => ({ success: true, accounts: ORG_ACCOUNTS });
export const uploadMediaForPost = async () => ({ success: true, media_url: 'r2://demo' });
export const publishPost = async () => { throw new Error('demo: publishing disabled'); };
