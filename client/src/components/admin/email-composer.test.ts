import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOMParser, parseHTML } from 'linkedom';
import { importEmailCopy } from '../../../../packages/email-composer/src/importCopy';
import { clipboardText, renderMessage } from '../../../../packages/email-composer/src/formatting';
import { mountEmailComposer } from '../../../../packages/email-composer/src/composer';
import { DEFAULT_EMAIL, renderBody } from '../../../../packages/email-composer/src/template';
import { mountAudiencePicker, recipientPayload, selectedRecipients } from '../../../../packages/email-composer/src/audiencePicker';
import { styleEmailPreview } from '../../../../packages/email-composer/src/preview';

const copy = `**Subject: Meet Clippster. Fewer apps. More content.**

CapCut for editing. Photoshop for thumbnails. Opus Clip for highlights.

**Clippster brings those everyday jobs into one content studio.**

- **Watch, record, and download:** Import footage from **Twitch and YouTube**.
- **Edit videos:** Effects, transitions, and auto captions.
- **Design images:** Thumbnails and banners.
- **Create with AI:** Images and videos.
- **Find highlights:** Pull moments from streams.
- **Publish and schedule:** Send to **TikTok, Instagram, YouTube, and X**.
- **Work together:** Collaborate with editors.

Available on **Windows and macOS**.

**See what you can bring into Clippster. Explore the studio and find your plan → [website link]**`;

beforeEach(() => {
  const { window } = parseHTML('<html><body></body></html>');
  vi.stubGlobal('document', window.document);
  vi.stubGlobal('Event', window.Event);
  // linkedom does not add the implied HTML/body elements that browsers add to fragments.
  vi.stubGlobal('DOMParser', class {
    parseFromString(html: string) {
      return new DOMParser().parseFromString(/<html[\s>]/i.test(html) ? html : `<html><body>${html}</body></html>`, 'text/html');
    }
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => vi.unstubAllGlobals());

describe('pasted email copy', () => {
  it('opens safe preview links in a new tab and blocks script URLs', () => {
    const { window: previewWindow } = parseHTML('<html><head></head><body><a href="https://clippster.app/signup?offer_preview=1">Get my discount</a></body></html>');
    const open = vi.fn();
    vi.stubGlobal('window', { open });
    styleEmailPreview({ contentDocument: previewWindow.document, contentWindow: previewWindow } as unknown as HTMLIFrameElement);
    previewWindow.document.querySelector('a')!.click();
    expect(open).toHaveBeenCalledWith('https://clippster.app/signup?offer_preview=1', '_blank', 'noopener,noreferrer');
    open.mockClear();
    previewWindow.document.querySelector('a')!.setAttribute('href', 'javascript:alert(1)');
    previewWindow.document.querySelector('a')!.click();
    expect(open).not.toHaveBeenCalled();
  });
  it('updates the body immediately while preserving a separately edited subject and button', () => {
    const host = document.createElement('div');
    const changed = vi.fn();
    const composer = mountEmailComposer(host, { ...DEFAULT_EMAIL, subject: 'Keep this subject', audience: 'all_users' }, changed);
    const copy = host.querySelector<HTMLTextAreaElement>('[data-copy]')!;
    copy.value = 'An update as you type.';
    copy.dispatchEvent(new Event('input', { bubbles: true }));
    expect(changed.mock.lastCall![0]).toContain('An update as you type.');
    expect(changed.mock.lastCall![2].subject).toBe('Keep this subject');
    expect(changed.mock.lastCall![0]).toContain('Visit Clippster');
    copy.value = '';
    copy.dispatchEvent(new Event('input', { bubbles: true }));
    expect(changed.mock.lastCall![1]).toBe(false);
    composer.destroy();
  });

  it('keeps pasted extras out of reused audiences and restores them after clearing', () => {
    const host = document.createElement('div');
    const picker = mountAudiencePicker(host, vi.fn(), vi.fn());
    const props = { recipients: [], selected: null, emails: 'extra@example.com', winback: false };
    const label = host.querySelector('textarea')!.parentElement!;
    picker.update({ ...props, reuse: true });
    expect(label.style.display).toBe('none');
    expect(recipientPayload(42, props.emails)).toEqual({ source_campaign_id: 42 });
    picker.update(props);
    expect(label.style.display).toBe('');
    expect(recipientPayload(undefined, props.emails)).toEqual({ recipient_emails: props.emails });
    picker.destroy();
  });

  it('pages the recipient list, shows subscription history, and selects individuals', () => {
    const host = document.createElement('div');
    const selection = vi.fn();
    const pasted = vi.fn();
    const rows = Array.from({ length: 120 }, (_, id) => ({ user_id: id + 1, name: `User ${id}`, email: `user${id}@example.com`, previous_plan: 'creator', ended_at: '2026-11-01T00:00:00Z', subscription_status: 'expired' }));
    const picker = mountAudiencePicker(host, selection, pasted);
    picker.update({ recipients: rows, selected: null, emails: '', winback: true });
    expect(host.querySelectorAll('[data-email]')).toHaveLength(50);
    expect(host.textContent).toContain('creator');
    host.querySelector<HTMLButtonElement>('[data-clear]')!.click();
    expect(selection).toHaveBeenLastCalledWith([]);
    picker.update({ recipients: rows, selected: [], emails: '', winback: true });
    const checkbox = host.querySelector<HTMLInputElement>('[data-email]')!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    expect(selection).toHaveBeenLastCalledWith(['user0@example.com']);
    host.querySelector<HTMLButtonElement>('[data-next]')!.click();
    expect(host.querySelector('[data-email]')!.getAttribute('data-email')).toBe('user50@example.com');
    const emails = host.querySelector<HTMLTextAreaElement>('[data-emails]')!;
    emails.value = Array.from({ length: 3000 }, (_, i) => `external${i}@example.com`).join('\n');
    emails.dispatchEvent(new Event('input', { bubbles: true }));
    expect(host.querySelector('[data-email-status]')!.textContent).toContain('3,000 / 3,000');
    expect(pasted).toHaveBeenLastCalledWith(emails.value);
    expect(selectedRecipients([{ ...rows[0], pasted: true }, { ...rows[1], source: 'additional' }], [])).toHaveLength(2);
    picker.destroy();
  });
  it('extracts the provided subject and CTA while preserving all seven bullets', () => {
    const imported = importEmailCopy(copy, 'Old subject');
    expect(imported.subject).toBe('Meet Clippster. Fewer apps. More content.');
    expect(imported.content.heading).toBe(imported.subject);
    expect(imported.content.url).toBe('');
    expect(imported.content.button).toContain('Explore the studio');
    expect(imported.content.signoff).toBe('');
    const html = renderBody(imported.content);
    expect(html.match(/<li /g)).toHaveLength(7);
    expect(html).toContain('<strong>Windows and macOS</strong>');
    expect(imported.content.message).not.toContain('Subject:');
    expect(imported.content.message).not.toContain('[website link]');
  });

  it('leaves body-only copy intact and imports explicit metadata and URL links', () => {
    const bodyOnly = importEmailCopy('Hello there.\n\nYour update is here.', 'Existing subject');
    expect(bodyOnly.subject).toBeUndefined();
    expect(bodyOnly.content.heading).toBe('Existing subject');
    expect(bodyOnly.content.message).toBe('Hello there.\n\nYour update is here.');
    expect(bodyOnly.content.includeButton).toBe(false);
    const imported = importEmailCopy('Subject: News\r\nPreheader: A quick update\r\n\r\nHello.\r\n\r\n[Explore the studio](https://clippster.app/pricing)', 'Old');
    expect(imported.preheader).toBe('A quick update');
    expect(imported.content.url).toBe('https://clippster.app/pricing');
    expect(imported.content.message).toBe('Hello.');
  });

  it('keeps arbitrary HTML inert and preserves semantic clipboard formatting', () => {
    expect(renderMessage('<img src=x onerror=alert(1)> **Hello**')).toContain('&lt;img');
    expect(renderMessage('<script>alert(1)</script>')).not.toContain('<script>');
    const text = clipboardText('<p><strong>Subject: News</strong></p><p>Hello <b>creators</b></p><ul><li><strong>Edit:</strong> Videos</li><li>Images</li></ul><script>alert(1)</script>');
    expect(text).toContain('**Subject: News**');
    expect(text).toContain('Hello **creators**');
    expect(text).toContain('- **Edit:** Videos');
    expect(text).not.toContain('alert');
    expect(renderMessage(text).match(/<li /g)).toHaveLength(2);
  });

  it('fills the shared editor, blocks a missing URL, and retains formatting after reload', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const onChange = vi.fn();
    const props = { ...DEFAULT_EMAIL, audience: 'custom' };
    let composer = mountEmailComposer(host, props, onChange);
    const source = host.querySelector<HTMLTextAreaElement>('[data-copy]')!;
    source.value = copy;
    source.dispatchEvent(new Event('input', { bubbles: true }));
    expect(host.querySelector('[data-fill]')).toBeNull();
    host.querySelector<HTMLButtonElement>('[data-mode="preview"]')!.click();
    const [body, valid, metadata] = onChange.mock.lastCall!;
    expect(valid).toBe(false);
    expect(metadata.subject).toBe('Meet Clippster. Fewer apps. More content.');
    const url = host.querySelector<HTMLInputElement>('[data-option="url"]')!;
    url.value = 'https://clippster.app';
    url.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange.mock.lastCall![1]).toBe(true);
    expect(host.querySelector<HTMLIFrameElement>('iframe')!.srcdoc).toContain('<strong>Windows and macOS</strong>');
    composer.destroy();
    composer = mountEmailComposer(host, { ...props, body, ...metadata }, onChange);
    const message = host.querySelector<HTMLTextAreaElement>('[data-field="message"]')!;
    expect(message.value).toContain('**Windows and macOS**');
    expect(message.value.match(/^- /gm)).toHaveLength(7);
    const reloadedUrl = host.querySelector<HTMLInputElement>('[data-option="url"]')!;
    expect(reloadedUrl.value).toBe('');
    reloadedUrl.value = 'javascript:alert(1)';
    reloadedUrl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(onChange.mock.lastCall![1]).toBe(false);
    expect(onChange.mock.lastCall![0]).not.toContain('href="javascript:');
    composer.destroy();
  });
});
