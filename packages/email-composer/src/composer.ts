import { defaultContent, escapeHtml, insertOffer, renderBody, renderEmail, validButtonUrl } from './template'
import type { EmailContent } from './template'
import { applyEmailStyles, styleEmailPreview } from './preview'
import { clipboardText } from './formatting'
import { importEmailCopy } from './importCopy'
import './composer.css'

export interface ComposerProps {
  body: string
  subject: string
  preheader: string
  audience: string
  offerBlock?: string
}

export type ComposerMetadata = Pick<ComposerProps, 'subject' | 'preheader'>

/** Framework-independent editor shared by the Vue desktop and React web admin. */
export function mountEmailComposer(
  host: HTMLElement,
  initial: ComposerProps,
  onChange: (body: string, valid: boolean, metadata: ComposerMetadata) => void
) {
  let props = initial
  let content: EmailContent = { ...defaultContent }
  let lastBody = ''
  let preview = false
  const abort = new AbortController()
  const { signal } = abort
  host.classList.add('email-composer')
  host.innerHTML = `<div class="email-composer-toolbar"><div role="group" aria-label="Email mode"><button type="button" data-mode="edit" aria-pressed="true">Edit template</button><button type="button" data-mode="preview" aria-pressed="false">Preview email</button></div><div role="group" aria-label="Preview size"><button type="button" data-width="desktop" aria-pressed="true">Desktop</button><button type="button" data-width="mobile" aria-pressed="false">Mobile</button></div></div><div class="email-composer-workspace"><div class="email-composer-canvas"><p class="email-composer-hint">Click the text below to edit your email.</p><div class="email-composer-inbox" hidden></div><div class="email-composer-document"></div><iframe class="email-composer-preview" title="Email preview" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" hidden></iframe></div><aside class="email-composer-options"><h3>Email options</h3><label class="email-composer-check"><input type="checkbox" data-option="button"> Include action button</label><label>Button destination<input type="url" data-option="url" aria-label="Button destination" placeholder="https://clippster.app"></label><p class="email-composer-error" role="status"></p><p>Logo, colors, Discord, and company footer carry across every email.</p><p>Use Send test below to check the email in your own inbox.</p></aside></div>`
  const documentEl = host.querySelector<HTMLElement>('.email-composer-document')!
  const frame = host.querySelector<HTMLIFrameElement>('iframe')!
  const inbox = host.querySelector<HTMLElement>('.email-composer-inbox')!
  const buttonOption = host.querySelector<HTMLInputElement>('[data-option="button"]')!
  const urlOption = host.querySelector<HTMLInputElement>('[data-option="url"]')!
  const workspace = host.querySelector<HTMLElement>('.email-composer-workspace')!
  const source = document.createElement('aside')
  source.className = 'email-composer-source'
  source.innerHTML = `<h3>Email content</h3><label>Subject<input data-metadata="subject"></label><label>Inbox preview · optional<input data-metadata="preheader" placeholder="Short inbox preview text…"></label><label>Email copy<textarea data-copy rows="10" aria-label="Email copy" placeholder="Paste or write your email body here…"></textarea></label><p>Changes update the email immediately. Paragraphs, bold text and bullet lists are preserved.</p><p data-import-status role="status" aria-live="polite"></p><label>Email headline<input data-content="heading"></label><label>Button text<input data-content="button"></label>`
  source.append(host.querySelector('.email-composer-options')!)
  workspace.prepend(source)
  const copyInput = source.querySelector<HTMLTextAreaElement>('[data-copy]')!
  const importStatus = source.querySelector<HTMLElement>('[data-import-status]')!

  function syncFields() {
    source.querySelectorAll<HTMLInputElement>('[data-metadata]').forEach(input => {
      input.value = props[input.dataset.metadata as keyof ComposerMetadata]
    })
    source.querySelectorAll<HTMLInputElement>('[data-content]').forEach(input => {
      input.value = content[input.dataset.content as 'heading' | 'button']
    })
  }

  function fit() {
    documentEl.querySelectorAll('textarea').forEach((input) => {
      input.style.height = 'auto'
      input.style.height = `${input.scrollHeight + 2}px`
    })
  }
  function readBody(body: string) {
    const doc = new DOMParser().parseFromString(body, 'text/html')
    content = { ...defaultContent }
    for (const key of ['category', 'heading', 'message', 'signoff', 'button'] as const) {
      const element = doc.querySelector(`[data-email-field="${key}"]`)
      if (element) {
        if (key === 'message' && element.hasAttribute('data-email-source')) {
          content.message = element.getAttribute('data-email-source')!
          continue
        }
        element.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
        content[key] = element.textContent || ''
      }
    }
    const button = doc.querySelector('[data-email-field="button"]')
    content.includeButton = !!button
    copyInput.value = [content.message, content.signoff].filter(Boolean).join('\n\n')
    content.url = button?.getAttribute('data-email-url') ?? button?.getAttribute('href') ?? defaultContent.url
  }
  function drawEditor() {
    // Only our generated template is inserted into the admin document, never arbitrary campaign HTML.
    const html = renderEmail(insertOffer(renderBody(content, true), props.offerBlock), props.preheader, props.audience)
    documentEl.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
    applyEmailStyles(documentEl)
    buttonOption.checked = content.includeButton
    urlOption.value = content.url
    urlOption.disabled = !content.includeButton
    syncFields()
    fit()
  }
  function drawPreview() {
    inbox.innerHTML = `<strong>${escapeHtml(props.subject)}</strong><span>Clippster &lt;support@clippster.app&gt;</span><span>${escapeHtml(props.preheader)}</span>`
    frame.srcdoc = renderEmail(insertOffer(lastBody, props.offerBlock), props.preheader, props.audience)
  }
  function fitPreview() {
    const shell = frame.contentDocument?.querySelector('.email-shell')
    if (shell) frame.style.height = `${Math.ceil(shell.getBoundingClientRect().height)}px`
  }
  function emit() {
    lastBody = renderBody(content)
    const valid =
      !!content.heading.trim() &&
      !!content.message.trim() &&
      (!content.includeButton || (!!content.button.trim() && validButtonUrl(content.url)))
    host.querySelector<HTMLElement>('.email-composer-error')!.textContent = valid
      ? ''
      : 'Add a heading and message, and a valid http(s) button destination.'
    onChange(lastBody, valid, { subject: props.subject, preheader: props.preheader })
  }
  function setPreview(value: boolean) {
    preview = value
    host.dataset.preview = String(value)
    documentEl.hidden = value
    frame.hidden = !value
    inbox.hidden = !value
    host.querySelector<HTMLElement>('.email-composer-hint')!.hidden = value
    host
      .querySelectorAll<HTMLButtonElement>('[data-mode]')
      .forEach((button) =>
        button.setAttribute('aria-pressed', String((button.dataset.mode === 'preview') === value))
      )
    if (value) drawPreview()
    else fit()
  }
  host.addEventListener(
    'input',
    (event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement
      if (target === copyInput) {
        const imported = importEmailCopy(copyInput.value, props.subject)
        content = { ...content, message: imported.content.message, signoff: '',
          ...(imported.content.includeButton ? { button: imported.content.button, url: imported.content.url, includeButton: true } : {}) }
        props = { ...props, subject: imported.subject ?? props.subject, preheader: imported.preheader ?? props.preheader }
        drawEditor()
        emit()
        if (preview) drawPreview()
        importStatus.textContent = 'Email updated.'
      } else if (target.dataset.metadata) {
        const key = target.dataset.metadata as keyof ComposerMetadata
        props = { ...props, [key]: target.value }
        emit()
        if (preview) drawPreview()
      } else if (target.dataset.content) {
        content[target.dataset.content as 'heading' | 'button'] = target.value
        drawEditor()
        emit()
        if (preview) drawPreview()
      } else if (target.dataset.field) {
        const key = target.dataset.field as
          | 'category'
          | 'heading'
          | 'message'
          | 'signoff'
          | 'button'
        content[key] = target.value
        syncFields()
        fit()
        emit()
      } else if (target === urlOption) {
        content.url = target.value
        drawEditor()
        emit()
        if (preview) drawPreview()
      } else if (target === buttonOption) {
        content.includeButton = target.checked
        drawEditor()
        emit()
        if (preview) drawPreview()
      }
    },
    { signal }
  )
  host.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement
      const link = target.closest<HTMLAnchorElement>('.email-composer-document a')
      if (link) {
        event.preventDefault()
        const href = link.getAttribute('href') ?? ''
        if (validButtonUrl(href)) window.open(href, '_blank', 'noopener,noreferrer')
        else importStatus.textContent = 'Sample offer: live emails contain a unique discount link to signup and checkout.'
      }
      const mode = target.closest<HTMLButtonElement>('[data-mode]')
      if (mode) setPreview(mode.dataset.mode === 'preview')
      const width = target.closest<HTMLButtonElement>('[data-width]')
      if (width) {
        host.dataset.mobile = String(width.dataset.width === 'mobile')
        host
          .querySelectorAll<HTMLButtonElement>('[data-width]')
          .forEach((button) => button.setAttribute('aria-pressed', String(button === width)))
        if (preview) fitPreview()
        else fit()
      }
    },
    { signal }
  )
  copyInput.addEventListener('paste', event => {
    const html = event.clipboardData?.getData('text/html')
    if (!html) return
    const text = clipboardText(html)
    if (!text) return
    event.preventDefault()
    copyInput.setRangeText(text, copyInput.selectionStart, copyInput.selectionEnd, 'end')
    copyInput.dispatchEvent(new Event('input', { bubbles: true }))
  }, { signal })
  frame.addEventListener(
    'load',
    () => {
      styleEmailPreview(frame)
      fitPreview()
    },
    { signal }
  )
  const observer = new ResizeObserver(() => {
    if (!preview) fit()
    else fitPreview()
  })
  observer.observe(host)
  function update(next: ComposerProps) {
    const layoutChanged = next.audience !== props.audience || next.offerBlock !== props.offerBlock
    props = next
    if (next.body !== lastBody) {
      lastBody = next.body
      readBody(next.body)
      drawEditor()
    } else if (layoutChanged) drawEditor()
    syncFields()
    if (preview) drawPreview()
  }
  update(initial)
  return {
    update,
    preview: () => setPreview(true),
    destroy: () => {
      abort.abort()
      observer.disconnect()
      host.replaceChildren()
    }
  }
}
