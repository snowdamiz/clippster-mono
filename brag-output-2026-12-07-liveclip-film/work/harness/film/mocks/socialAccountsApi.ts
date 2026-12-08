export * from '@/services/socialAccountsApi?real';
export async function listSocialAccounts() { return { success: true, accounts: [] }; }
export function uploadMediaForPost(): Promise<any> { return new Promise(() => {}); }
export async function publishPost() { throw new Error('Publishing is disabled in the film fixture'); }
