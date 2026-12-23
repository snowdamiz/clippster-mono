import { escapeHtml } from './template'
import type { OfferRecipient } from './subscriptionOffer'
import './audiencePicker.css'

export const originalAudience = { value: 'custom', label: 'Original list', desc: 'All saved addresses' }

export function recipientPayload(sourceId: number | undefined, emails: string) {
  return sourceId === undefined ? { recipient_emails: emails } : { source_campaign_id: sourceId }
}

export function selectedRecipients(rows: OfferRecipient[], emails: string[] | null) {
  if (emails === null) return rows
  const selected = new Set(emails)
  return rows.filter((row) => row.pasted || row.source === 'additional' || selected.has(row.email))
}

export function mountAudiencePicker(
  host: HTMLElement,
  onSelection: (emails: string[] | null) => void,
  onEmails: (value: string) => void
) {
  const abort = new AbortController()
  const { signal } = abort
  host.classList.add('campaign-audience')
  host.innerHTML = `<details open><summary>Choose recipients <span data-count></span></summary><div class="campaign-audience-tools"><button type="button" data-all>Select all</button><button type="button" data-clear>Clear selection</button><input type="search" data-search aria-label="Search recipients" placeholder="Search name or email…"></div><div data-list class="campaign-audience-list"></div><div class="campaign-audience-tools"><button type="button" data-prev>Previous</button><span data-page></span><button type="button" data-next>Next</button></div></details><label class="campaign-audience-add">Add email addresses<textarea data-emails rows="3" placeholder="alex@example.com, sam@example.com" spellcheck="false"></textarea></label><p data-email-status role="status">Up to 3,000 addresses. Separate with commas, spaces, semicolons or new lines. Duplicates are removed; unsubscribed addresses are excluded.</p>`
  const get = <T extends HTMLElement>(key: string) => host.querySelector<T>(`[data-${key}]`)!
  const search = get<HTMLInputElement>('search'),
    emails = get<HTMLTextAreaElement>('emails')
  let rows: OfferRecipient[] = [],
    selected: string[] | null = null,
    winback = false,
    page = 0
  function draw() {
    const base = rows.filter((row) => row.source !== 'additional')
    const matches = base.filter((row) =>
      `${row.name ?? ''} ${row.email}`.toLowerCase().includes(search.value.toLowerCase())
    )
    page = Math.min(page, Math.max(0, Math.ceil(matches.length / 50) - 1))
    get('count').textContent = `· ${selectedRecipients(rows, selected).length} selected`
    get('list').innerHTML =
      matches
        .slice(page * 50, page * 50 + 50)
        .map((row) => {
          const ended = row.ended_at
            ? new Date(row.ended_at).toLocaleDateString()
            : 'Date unavailable'
          return `<label class="campaign-audience-person"><input type="checkbox" data-email="${escapeHtml(row.email)}" ${row.pasted || selected === null || selected.includes(row.email) ? 'checked' : ''} ${row.pasted ? 'disabled' : ''}><span><strong>${escapeHtml(row.name || row.email)}</strong>${row.name ? `<small>${escapeHtml(row.email)}</small>` : ''}${row.pasted ? '<small>Also in pasted addresses · remove below to exclude</small>' : ''}</span>${winback ? `<span class="campaign-audience-history"><strong>${escapeHtml(row.previous_plan || 'Previous plan unavailable')}</strong><small>${escapeHtml(row.subscription_status || 'Ended')} · ${escapeHtml(ended)}</small></span>` : ''}</label>`
        })
        .join('') || '<p>No matching recipients.</p>'
    get('page').textContent =
      `${matches.length ? page * 50 + 1 : 0}–${Math.min((page + 1) * 50, matches.length)} of ${matches.length}`
    get<HTMLButtonElement>('prev').disabled = page === 0
    get<HTMLButtonElement>('next').disabled = (page + 1) * 50 >= matches.length
  }
  host.addEventListener(
    'click',
    (event) => {
      const el = event.target as HTMLElement
      if (el.closest('[data-all]')) onSelection(null)
      if (el.closest('[data-clear]')) onSelection([])
      if (el.closest('[data-prev]')) {
        page--
        draw()
      }
      if (el.closest('[data-next]')) {
        page++
        draw()
      }
    },
    { signal }
  )
  host.addEventListener(
    'change',
    (event) => {
      const el = event.target as HTMLInputElement
      if (!el.dataset.email) return
      const next = new Set(
        selected ?? rows.filter((row) => row.source !== 'additional').map((row) => row.email)
      )
      if (el.checked) next.add(el.dataset.email)
      else next.delete(el.dataset.email)
      onSelection([...next])
    },
    { signal }
  )
  search.addEventListener(
    'input',
    () => {
      page = 0
      draw()
    },
    { signal }
  )
  emails.addEventListener(
    'input',
    () => {
      const addresses = emails.value
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map((email) => email.toLowerCase())
      const unique = new Set(addresses)
      const invalid = addresses.filter((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      get('email-status').textContent =
        `${unique.size.toLocaleString()} / 3,000 unique addresses · ${addresses.length - unique.size} duplicates${invalid.length ? ` · ${invalid.length} invalid addresses to correct` : ''}${unique.size > 3000 ? ' · Remove addresses above the 3,000 limit' : ''}`
      onEmails(emails.value)
    },
    { signal }
  )
  return {
    update(next: {
      recipients: OfferRecipient[]
      selected: string[] | null
      emails: string
      reuse?: boolean
      winback: boolean
    }) {
      emails.parentElement!.style.display = next.reuse ? 'none' : ''
      get('email-status').hidden = !!next.reuse
      rows = next.recipients
      selected = next.selected
      winback = next.winback
      if (emails.value !== next.emails) emails.value = next.emails
      draw()
    },
    destroy() {
      abort.abort()
      host.replaceChildren()
    }
  }
}
