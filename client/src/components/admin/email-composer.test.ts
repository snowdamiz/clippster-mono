import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOMParser, parseHTML } from 'linkedom';
import { importEmailCopy } from '../../../../packages/email-composer/src/importCopy';
import { clipboardText, renderMessage } from '../../../../packages/email-composer/src/formatting';
import { mountEmailComposer } from '../../../../packages/email-composer/src/composer';
import { DEFAULT_EMAIL, renderBody } from '../../../../packages/email-composer/src/template';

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
    host.querySelector<HTMLButtonElement>('[data-fill]')!.click();
    expect(host.dataset.preview).toBe('true');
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
