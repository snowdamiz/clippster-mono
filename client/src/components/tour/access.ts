import { guides, type TourId, type TourStep } from '@clippster/app-tour';
import { subscriptionCoversAccess, needsPlanSelection, type PlanAccount } from '@clippster/shared-types';
import { canAccessAIVideo, canAccessCreatorTools } from '@/utils/aiVideoAccess';
import { canAccessCampaigns, canAccessImageEditor } from '@/utils/featureAccess';

export interface TourPermissions {
  isRestricted: boolean;
  allowPersonalSocial: boolean;
  allowClipperProfile: boolean;
  allowCustomPrompts: boolean;
  allowAssetUploads: boolean;
  allowAi: boolean;
}

export function desktopGuides(
  user: PlanAccount | null | undefined,
  permissions: TourPermissions,
  live: boolean,
  conflict: boolean
) {
  const result = new Map<TourId, TourStep[]>();
  if (!user || needsPlanSelection(user)) return result;
  const sub = user.subscription;
  if (!user.is_admin && user.owned_organization_id && sub?.status !== 'active') return result;
  const personal = !permissions.isRestricted;
  const paid = canAccessAIVideo(user);
  const creator = canAccessCreatorTools(user);
  const exempt = !!(user.is_admin || user.created_by_organization_id || user.owned_organization_id);
  const subscribed = exempt || subscriptionCoversAccess(sub);
  const advanced = exempt || (subscribed && ['creator', 'pro'].includes(sub?.tier ?? ''));
  const ai =
    !!user.is_admin ||
    (sub?.tier !== 'basic' &&
      (!('subscription_tier' in user) || user.subscription_tier !== 'basic') &&
      (personal || permissions.allowAi));
  const individualImage = !user.is_admin && !subscribed ? { ...user, subscription: null } : user;
  const image = canAccessImageEditor(individualImage);
  const prompts = advanced && ai && (personal || permissions.allowCustomPrompts);
  const enabled: Record<TourId, boolean> = {
    landing_org: false,
    team_shortcuts: false,
    desktop_sidebar: true,
    page_creators: personal && subscribed,
    page_live_clip: live && subscribed,
    page_vods: true,
    page_projects: true,
    page_video_editor: true,
    page_image_editor: image,
    manual_clip: true,
    detection: ai,
    build: true,
    publish: personal || permissions.allowPersonalSocial,
    automation: personal && subscribed,
    multicam: true,
    director: true,
    recording: true,
    ai_video: paid,
    ai_image: creator,
    thumbnail: creator && image,
    prompts,
    audio: true,
    campaigns: advanced && canAccessCampaigns(user),
    clipper_profile: advanced && (personal || permissions.allowClipperProfile),
    shortcuts: true,
    plan_access: paid,
    overlay_first: creator,
    overlay_blank: creator,
    overlay_layers: creator,
    overlay_scenes: creator,
    overlay_motion: creator,
    overlay_ai: creator,
    overlay_studio: creator,
    overlay_export: creator,
    overlay_conflict: creator && conflict,
  };
  for (const id of Object.keys(enabled) as TourId[]) {
    if (!enabled[id]) continue;
    const steps: TourStep[] = [];
    for (const original of guides[id].steps) {
      const step: TourStep = { ...original };
      if (
        !ai &&
        [
          'let-ai-suggest-moments',
          'find-a-spoken-line',
          'look-for-highlights-live',
          'choose-what-happens-next',
          'limit-how-much-gets-scanned',
          'check-the-limit',
        ].includes(step.id)
      )
        continue;
      if (step.id === 'pick-when-to-capture' && (!ai || !live)) {
        step.body = 'VOD automation checks for recordings posted after a stream and saves them for you.';
        step.hint = 'VOD = a recording available after a stream';
      }
      if (!ai && step.id === 'set-a-shared-crop-first')
        step.body = 'Choose the visible area before cutting clips. Skip this if the speaker moves around.';
      if (!prompts && step.id === 'describe-a-good-moment')
        step.hint = 'Choose a built-in prompt that fits your recording.';
      if (!personal && ['choose-when-it-goes-out', 'review-before-committing'].includes(step.id)) continue;
      if (!personal && !permissions.allowAssetUploads && step.id === 'recognize-reusable-branding') continue;
      if (!advanced && step.target === 'nav-messages') continue;
      if (!creator && id === 'plan_access' && step.target !== 'nav-ai-video') continue;
      if (!creator && step.id === 'decide-what-to-show') step.hint = 'Start with a short test recording.';
      if (!image && (step.id === 'choose-image-for-artwork' || step.id === 'make-an-image-in-chat'))
        step.body = step.body.split(' Thumbnail')[0];
      if (!image && step.id === 'describe-your-picture')
        step.body = 'Name the subject and the setting. Leave empty space for a headline.';
      steps.push(step);
    }
    if (steps.length) result.set(id, steps);
  }
  return result;
}
