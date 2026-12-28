import type { TourStep } from '@clippster/app-tour';

// Prefer visible controls in the active workspace. Steps requiring a specific
// example (a saved kit, a draft or an animation) can use the practice scene.
const selectors: Record<string, string> = {
  'choose-image-for-artwork': '[aria-label="Project type"] button:first-child',
  'make-artwork-with-chat': '[aria-label="Project type"] button:first-child',
  'make-a-video-cover': '[aria-label="Project type"] button:nth-child(2)',
  'keep-the-headline-editable': '[aria-label="Thumbnail workflow"]',
  'name-the-project': '#ai-image-project-name',
  'check-the-right-episode': '[data-tour-id="tour-vod-page"] .card-grid:not([aria-busy]) > :first-child',
  'start-with-a-ready-made-layout': '.overlay-editor .choices button:last-child',
  'start-with-an-empty-picture': '.overlay-editor .choices button:first-child',
  'keep-your-design': '.overlay-editor [aria-label="Save project"]',
  'choose-one-piece-to-edit': '.overlay-editor .row.tile',
  'name-the-layer-for-yourself': '.overlay-editor input[title="Layer name"]',
  'find-what-s-covering-the-video': '.overlay-editor [aria-label="Visibility"]',
  'keep-the-frame-in-place': '.overlay-editor [aria-label="Lock"]',
  'leave-space-for-your-footage': '.overlay-editor [aria-label="Background color"]',
  'see-movement-over-time': '.overlay-editor [aria-label="Motion tracks"]',
  'watch-the-join': '.overlay-editor [aria-label="Play / pause"]',
  'ask-for-a-design-change': '.overlay-editor [aria-label="Create with AI"]',
  'give-one-clear-instruction': '.overlay-editor aside.chat textarea',
  'check-the-scope-of-the-draft': '.overlay-editor canvas[data-draft]',
};
const overlayActions: Record<string, string> = {
  'find-a-moving-design': 'Animated',
  'leave-room-for-a-video': '+ Frame',
  'add-a-name': '+ Text',
  'place-your-own-logo': 'Import image',
  'draw-a-custom-shape': '+ Pen',
  'add-a-camera-opening': 'Webcam',
  'reuse-a-design-in-another-show': 'Save as kit',
  'find-a-saved-template': 'My kits',
  'keep-your-existing-layout': 'Style only',
  'turn-on-movement': 'Animated',
  'remember-a-position': '◆ Set key',
  'decide-whether-to-keep-it': 'Apply revision',
  'return-to-an-earlier-design': 'Restore',
  'see-your-artwork-over-video': 'Recording Studio',
  'choose-what-to-take-with-you': 'Export pack',
  'save-one-still-picture': 'Download scene PNG',
  'keep-the-movement': 'Export animated WebM',
  'take-all-the-scenes': 'Download entire pack',
  'protect-your-edits': 'Save a copy',
};
const homePages: Record<string, string> = {
  aiHome: '/ai-image',
  videoHome: '/ai-video',
  ovProjects: '/overlay-creator',
};

export function liveAnchor(step: TourStep, path: string) {
  const action = overlayActions[step.id];
  let selector = selectors[step.id];
  if (action) selector = '.overlay-editor button';
  if (
    step.scene &&
    homePages[step.scene] === path &&
    !step.target &&
    step.box &&
    step.id !== 'check-the-saved-version'
  )
    selector = '.page-header__actions button';
  if (!selector) return;
  const modal = document.querySelector('dialog[open]:not(.clip-guide)');
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
    (el) =>
      (!modal || modal.contains(el)) &&
      el.getClientRects().length &&
      !el.matches(':disabled') &&
      (!action || el.textContent?.trim() === action)
  );
}
