export interface SocialConnectionHealth {
  platform: string;
  provider?: string | null;
  provider_status?: string | null;
  is_active?: boolean;
  token_expires_at?: string | null;
}

export function isProviderManagedConnection(account: SocialConnectionHealth): boolean {
  if (account.provider) return account.provider === 'post_for_me';
  return ['instagram', 'x', 'twitter', 'tiktok', 'youtube'].includes(account.platform.toLowerCase());
}

export function isSocialConnectionDisconnected(account: SocialConnectionHealth): boolean {
  return account.provider_status === 'disconnected' || account.is_active === false;
}

export function socialConnectionNeedsReconnect(account: SocialConnectionHealth): boolean {
  if (isSocialConnectionDisconnected(account)) return true;
  // Managed providers renew short-lived access tokens without another sign-in.
  if (isProviderManagedConnection(account) || !account.token_expires_at) return false;
  return new Date(account.token_expires_at).getTime() <= Date.now();
}
