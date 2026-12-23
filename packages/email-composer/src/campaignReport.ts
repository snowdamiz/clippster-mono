import { escapeHtml } from './formatting'
import './offerSettings.css'

type Timestamp = string | null
interface Recipient {
  email: string
  code: string | null
  status: string
  error: string | null
  sent_at: Timestamp
  tracked: boolean
  delivered_at: Timestamp
  bounced_at: Timestamp
  complained_at: Timestamp
  first_opened_at: Timestamp
  last_opened_at: Timestamp
  open_count: number
  clicks: { at: string; destination: string | null }[]
  signed_up_at: Timestamp
  purchased_at: Timestamp
  revenue_usd: string | null
  redeemed_at: Timestamp
}

export interface CampaignReport {
  window_days: number
  redeemed_count: number
  recipients: Recipient[]
}

const segments: Record<string, (row: Recipient) => boolean> = {
  Sent: row => row.status === 'sent',
  Failed: row => row.status === 'failed',
  Delivered: row => !!row.delivered_at,
  Bounced: row => !!row.bounced_at,
  Complaints: row => !!row.complained_at,
  Opened: row => !!row.first_opened_at,
  Clicked: row => row.clicks.length > 0,
  'Signed up': row => !!row.signed_up_at,
  Purchased: row => !!row.purchased_at,
  Redeemed: row => !!row.redeemed_at,
}

const date = (value: Timestamp) => value ? escapeHtml(new Date(value).toLocaleString()) : '—'
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const mounted = new WeakMap<HTMLElement, CampaignReport>()

export function mountCampaignReport(host: HTMLElement, report: CampaignReport) {
  if (mounted.get(host) === report) return
  mounted.set(host, report)
  const rows = report.recipients
  const hasEvents = rows.some(row => row.delivered_at || row.bounced_at || row.complained_at || row.first_opened_at || row.clicks.length)
  const delivered = rows.filter(segments.Delivered)
  const revenue = rows.reduce((sum, row) => sum + Number(row.revenue_usd || 0), 0)
  const cards = Object.entries(segments).map(([name, matches]) => {
    const unavailable = !hasEvents && ['Delivered', 'Bounced', 'Complaints', 'Opened', 'Clicked'].includes(name)
    const rate = delivered.length && ['Opened', 'Clicked'].includes(name)
      ? ` · ${(100 * delivered.filter(matches).length / delivered.length).toFixed(1)}%` : ''
    return `<button type="button" aria-pressed="false" data-segment="${name}" ${unavailable ? 'disabled' : ''}>${name}<strong>${unavailable ? '—' : rows.filter(matches).length}${rate}</strong></button>`
  })
  host.classList.add('campaign-report')
  host.innerHTML = `<div class="campaign-metrics">${cards.join('')}<div>Recorded value<strong>${money.format(revenue)}</strong></div></div>
    <p>${hasEvents ? 'Opens and clicks count unique recipients. Rates use confirmed deliveries. Privacy tools and bots can affect these counts.' : 'No delivery or engagement events recorded. Earlier sends cannot be tracked retroactively.'}</p>
    <p>Signups and personal purchases match the email within ${Number(report.window_days)} days of sending. They can include unrelated activity and renewals. Recorded value may exclude discounts. Redemptions confirm code use.</p>
    <div class="campaign-controls"><input type="search" aria-label="Search email or code" placeholder="Search email or code">
    <button type="button" data-reset>All recipients</button><span aria-live="polite"></span>
    <button type="button" data-prev>Previous</button><button type="button" data-next>Next</button></div>
    <div class="subscription-offer-results"><table><thead><tr>${['Recipient', 'Delivery', 'Opens', 'Clicks', 'Signed up', 'Purchased', 'Code', 'Redeemed'].map(title => `<th scope="col">${title}</th>`).join('')}</tr></thead>
    <tbody></tbody></table></div>`

  let segment = ''
  let page = 0
  const size = 50
  const search = host.querySelector('input')!
  const prev = host.querySelector<HTMLButtonElement>('[data-prev]')!
  const next = host.querySelector<HTMLButtonElement>('[data-next]')!
  const buttons = host.querySelectorAll<HTMLButtonElement>('[data-segment]')
  function draw() {
    const term = search.value.trim().toLowerCase()
    const filtered = rows.filter(row => (!segment || segments[segment](row)) &&
      (!term || row.email.toLowerCase().includes(term) || row.code?.toLowerCase().includes(term)))
    const start = page * size
    prev.disabled = !page
    next.disabled = start + size >= filtered.length
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.segment === segment)))
    host.querySelector('[aria-live]')!.textContent = filtered.length ? `${start + 1}–${Math.min(start + size, filtered.length)} of ${filtered.length}` : 'No matches'
    host.querySelector('tbody')!.innerHTML = filtered.slice(start, start + size).map(row => {
      const events = [['Delivered', row.delivered_at], ['Bounced', row.bounced_at], ['Complaint', row.complained_at]]
        .map(([label, at]) => at ? `${label}<small>${date(at)}</small>` : '').join('')
      const clicks = row.clicks.map(click => `<small>${escapeHtml(click.destination || 'Link')} · ${date(click.at)}</small>`).join('')
      return `<tr><td>${escapeHtml(row.email)}<small>${escapeHtml(row.status)} · ${date(row.sent_at)}</small>${row.error ? `<small>${escapeHtml(row.error)}</small>` : ''}</td>
        <td>${events || (row.tracked ? 'No event' : '—')}</td>
        <td>${row.open_count ? `${Number(row.open_count)}<small>First ${date(row.first_opened_at)}</small><small>Last ${date(row.last_opened_at)}</small>` : '—'}</td>
        <td>${clicks ? `<details><summary>${row.clicks.length} clicks</summary>${clicks}</details>` : '—'}</td>
        <td>${date(row.signed_up_at)}</td><td>${row.purchased_at ? money.format(Number(row.revenue_usd)) : ''}<small>${date(row.purchased_at)}</small></td>
        <td>${escapeHtml(row.code || '—')}</td><td>${date(row.redeemed_at)}</td></tr>`
    }).join('')
    host.querySelector('.subscription-offer-results')!.scrollTop = 0
  }
  search.oninput = () => { page = 0; draw() }
  buttons.forEach(button => {
    button.onclick = () => { segment = segment === button.dataset.segment ? '' : button.dataset.segment!; page = 0; draw() }
  })
  host.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = () => { search.value = ''; segment = ''; page = 0; draw() }
  prev.onclick = () => { page--; draw() }
  next.onclick = () => { page++; draw() }
  draw()
}
