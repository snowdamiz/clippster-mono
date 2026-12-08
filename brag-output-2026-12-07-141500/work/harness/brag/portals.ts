// Collect reka/teleport portal roots under #portal so the film camera transforms
// them together with the app. #overlay (cursor, captions) stays untransformed.
export function setupPortals() {
  const portal = document.createElement('div');
  portal.id = 'portal';
  document.body.insertBefore(portal, document.getElementById('overlay'));
  const keep = new Set(['app', 'overlay', 'portal']);
  const move = () => {
    for (const el of Array.from(document.body.children)) {
      if (!keep.has((el as HTMLElement).id) && el.tagName !== 'SCRIPT') portal.appendChild(el);
    }
  };
  new MutationObserver(move).observe(document.body, { childList: true });
}
