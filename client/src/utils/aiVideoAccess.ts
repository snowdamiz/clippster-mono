import { subscriptionCoversAccess, type PlanAccount } from '@clippster/shared-types';
type Subscriber = Pick<PlanAccount, 'subscription' | 'is_admin'> | null | undefined;
export function canAccessAIVideo(user: Subscriber): boolean {
  if (user?.is_admin) return true;
  const s = user?.subscription;
  return (
    !!s &&
    ['basic', 'starter', 'creator', 'pro'].includes(s.tier ?? '') &&
    !!s.end_date &&
    subscriptionCoversAccess(s)
  );
}
export function canAccessCreatorTools(user: Subscriber): boolean {
  if (user?.is_admin) return true;
  return ['creator', 'pro'].includes(user?.subscription?.tier ?? '') && canAccessAIVideo(user);
}
