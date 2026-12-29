import { subscriptionCoversAccess, type PlanAccount } from '@clippster/shared-types';
type Subscriber = Pick<PlanAccount, 'subscription'> | null | undefined;
export function canAccessAIVideo(user: Subscriber): boolean {
  const s = user?.subscription;
  return (
    !!s &&
    ['basic', 'starter', 'creator', 'pro'].includes(s.tier ?? '') &&
    !!s.end_date &&
    subscriptionCoversAccess(s)
  );
}
export function canAccessCreatorTools(user: Subscriber): boolean {
  return ['creator', 'pro'].includes(user?.subscription?.tier ?? '') && canAccessAIVideo(user);
}
