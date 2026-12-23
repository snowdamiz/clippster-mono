import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, Mail, RefreshCw, Send, UserPlus, Users } from 'lucide-react'
import { PageLayout } from '@/components/dashboard/PageLayout'
import { api } from '@/lib/api'
import './AdminMessagingPage.css'
import { EmailTemplateEditor } from '@/components/admin/EmailTemplateEditor'
import { DEFAULT_EMAIL, insertOffer, renderEmail } from '../../../../packages/email-composer/src/template'
import { isOfferAudience, offerAudiences, offerDefaults, previewOffer, validOffer, type OfferPlanPrice, type OfferRecipient, type OfferSettings } from '../../../../packages/email-composer/src/subscriptionOffer'
import { mountCampaignReport, type CampaignReport } from '../../../../packages/email-composer/src/campaignReport'
import { mountOfferSettings, renderRecipientReview } from '../../../../packages/email-composer/src/offerSettings'
import { originalAudience, recipientPayload, mountAudiencePicker, selectedRecipients as filterRecipients } from '../../../../packages/email-composer/src/audiencePicker'
import { styleEmailPreview } from '../../../../packages/email-composer/src/preview'

// ── Types ──────────────────────────────────────────────────────────────────

interface Campaign {
  id: number
  subject: string
  preheader?: string | null
  audience: string
  recipient_count: number
  sent_count: number
  failed_count: number
  suppressed_count: number
  status: string
  sent_at: string | null
  offer?: OfferSettings | null
}

interface FormState {
  audience: string
  recipientEmails: string
  subject: string
  preheader: string
  body: string
  testEmail: string
  offer: OfferSettings
}

interface RecipientPreview {
  requested_count: number
  recipient_count: number
  suppressed_count: number
  sample: string[]
  recipients?: OfferRecipient[]
  suppressed?: OfferRecipient[]
  plans?: OfferPlanPrice[]
}

// ── Constants ──────────────────────────────────────────────────────────────

const AUDIENCE_OPTIONS = [
  { value: 'all_users', label: 'All Users', desc: 'Every registered user', icon: Users },
  { value: 'waitlist', label: 'Waitlist', desc: 'Waitlist signups only', icon: UserPlus },
  ...offerAudiences.map(option => ({ ...option, icon: Users }))
]

function defaultForm(): FormState {
  return {
    audience: 'waitlist',
    recipientEmails: '',
    subject: DEFAULT_EMAIL.subject,
    preheader: DEFAULT_EMAIL.preheader,
    body: DEFAULT_EMAIL.body,
    testEmail: '',
    offer: offerDefaults('never_subscribed').offer
  }
}

function audienceLabel(a: string) {
  return AUDIENCE_OPTIONS.find((o) => o.value === a)?.label ?? a
}

function formatDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// ── Main Component ─────────────────────────────────────────────────────────

export function AdminMessagingPage() {
  const [form, setForm] = useState<FormState>(defaultForm())
  const [contentValid, setContentValid] = useState(true)
  const [sending, setSending] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [source, setSource] = useState<Campaign | null>(null)
  const audiences = source ? [...AUDIENCE_OPTIONS, { ...originalAudience, icon: Users }] : AUDIENCE_OPTIONS
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [retryingCampaignId, setRetryingCampaignId] = useState<number | null>(null)
  const [testing, setTesting] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [selectedEmails, setSelectedEmails] = useState<string[] | null>(null)
  const [report, setReport] = useState<{ id: number; data?: CampaignReport; error?: string }>()
  const audienceHost = useRef<HTMLDivElement>(null)
  const audiencePicker = useRef<ReturnType<typeof mountAudiencePicker>>(null)
  const offerHost = useRef<HTMLDivElement>(null)
  const offerEditor = useRef<ReturnType<typeof mountOfferSettings>>(null)
  const previewRequest = useRef(0)
  const [recipientPreview, setRecipientPreview] = useState<RecipientPreview>({
    requested_count: 0,
    recipient_count: 0,
    suppressed_count: 0,
    sample: []
  })

  const offerActive = isOfferAudience(form.audience)
  const offerBlock = offerActive ? previewOffer(form.offer) : undefined
  const offerRecipients = recipientPreview.recipients ?? []
  const offerSuppressed = recipientPreview.suppressed ?? []
  const selectedRecipients = filterRecipients(offerRecipients, selectedEmails)
  const deliverableCount = selectedRecipients.length
  const emailPreviewHtml = renderEmail(insertOffer(form.body, offerBlock), form.preheader, form.audience)

  const canSend =
    contentValid &&
    !loadingPreview &&
    !previewError &&
    form.subject.trim() &&
    form.body.trim() &&
    (!offerActive || validOffer(form.offer)) &&
    deliverableCount > 0

  const canSendTest = contentValid && form.subject.trim() && form.body.trim() && form.testEmail.trim() &&
    (!offerActive || validOffer(form.offer))

  const confirmRecipientText = `${deliverableCount} recipients`

  // ── API ──────────────────────────────────────────────────────────────────

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true)
    try {
      const res = await api.get<{ campaigns: Campaign[] }>('/admin/messaging/campaigns')
      setCampaigns(res.campaigns ?? [])
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const fetchPreview = useCallback(async () => {
    const request = ++previewRequest.current
    setLoadingPreview(true)
    setPreviewError('')
    try {
      const payload = { audience: form.audience, ...recipientPayload(source?.id, form.recipientEmails) }
      const res = await api.post<RecipientPreview & { success: boolean; error?: string }>(
        '/admin/messaging/preview',
        payload
      )
      if (res.success === false) throw new Error(res.error || 'Failed to resolve recipients')
      if (request !== previewRequest.current) return
      setRecipientPreview({
        requested_count: res.requested_count ?? 0,
        recipient_count: res.recipient_count ?? 0,
        suppressed_count: res.suppressed_count ?? 0,
        sample: res.sample ?? [],
        recipients: res.recipients,
        suppressed: res.suppressed,
        plans: res.plans
      })
    } catch (err) {
      if (request !== previewRequest.current) return
      setRecipientPreview({ requested_count: 0, recipient_count: 0, suppressed_count: 0, sample: [] })
      setPreviewError(err instanceof Error ? err.message : 'Failed to resolve recipients')
    } finally {
      if (request === previewRequest.current) setLoadingPreview(false)
    }
  }, [form.audience, form.recipientEmails, source])

  useEffect(() => {
    previewRequest.current++
    setLoadingPreview(true)
    const timeout = window.setTimeout(() => {
      fetchPreview()
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [fetchPreview])

  // ── Form helpers ─────────────────────────────────────────────────────────

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function selectAudience(audience: string, campaign = source) {
    if (audience === form.audience && campaign === source) return
    setSource(campaign)
    if (campaign !== source) audienceHost.current?.parentElement?.scrollIntoView({ block: 'start' })
    previewRequest.current++
    setLoadingPreview(true)
    setSelectedEmails(null)
    setRecipientPreview({ requested_count: 0, recipient_count: 0, suppressed_count: 0, sample: [] })
    setForm(prev => ({
      ...prev,
      ...(audience === prev.audience ? {} : isOfferAudience(audience) ? offerDefaults(audience) : isOfferAudience(prev.audience) ? DEFAULT_EMAIL : {}),
      audience
    }))
    setContentValid(true)
  }

  useEffect(() => {
    if (!offerActive || !offerHost.current) return
    const editor = mountOfferSettings(offerHost.current, offer => setForm(prev => ({ ...prev, offer })))
    offerEditor.current = editor
    return () => {
      editor.destroy()
      offerEditor.current = null
    }
  }, [offerActive, form.audience])

  useEffect(() => {
    offerEditor.current?.update({ offer: form.offer, plans: recipientPreview.plans ?? [] })
  }, [form.offer, offerRecipients, selectedEmails, recipientPreview.plans])

  useEffect(() => {
    if (!audienceHost.current) return
    const picker = mountAudiencePicker(audienceHost.current, setSelectedEmails, emails => setForm(prev => ({ ...prev, recipientEmails: emails })))
    audiencePicker.current = picker
    return () => { picker.destroy(); audiencePicker.current = null }
  }, [])
  useEffect(() => {
    audiencePicker.current?.update({ reuse: !!source, recipients: offerRecipients, selected: selectedEmails, emails: form.recipientEmails, winback: form.audience === 'win_back' })
  }, [offerRecipients, selectedEmails, form.recipientEmails, form.audience, source])

  async function openCampaignReport(id: number) {
    setReport({ id })
    try {
      const data = await api.get<CampaignReport & { error?: string }>(`/admin/messaging/campaigns/${id}/recipients`)
      setReport(current => current?.id === id ? data.error ? { id, error: data.error } : { id, data } : current)
    } catch {
      setReport(current => current?.id === id ? { id, error: 'Could not load campaign analytics.' } : current)
    }
  }

  // ── Send ─────────────────────────────────────────────────────────────────

  async function sendCampaign() {
    if (!canSend || sending) return
    setShowConfirm(false)
    setSending(true)
    try {
      const payload: Record<string, unknown> = {
        subject: form.subject,
        preheader: form.preheader,
        body: form.body,
        audience: form.audience
      }
      const selection = source ? selectedRecipients.map(row => row.email) : selectedEmails
      Object.assign(payload, recipientPayload(source?.id, form.recipientEmails), { selected_emails: selection })
      if (offerActive) {
        payload.offer = form.offer
      }
      const res = await api.post<{ success: boolean; error?: string; message?: string }>('/admin/messaging/send', payload)
      if (res.success === false) throw new Error(res.error || 'Failed to send campaign')
      setSelectedEmails(null)
      setSource(null)
      setForm(defaultForm())
      if (offerActive && res.message) window.alert(res.message)
      setContentValid(true)
      await fetchHistory()
      if (!source && form.audience === 'waitlist' && !form.recipientEmails) await fetchPreview()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to send campaign')
    } finally {
      setSending(false)
    }
  }

  async function sendTestCampaign() {
    if (!canSendTest || testing) return
    setTesting(true)
    try {
      const res = await api.post<{ success: boolean; error?: string }>('/admin/messaging/test', {
        subject: form.subject,
        preheader: form.preheader,
        body: form.body,
        audience: form.audience,
        test_email: form.testEmail,
        ...(offerActive ? { offer: form.offer } : {})
      })
      if (res.success === false) throw new Error(res.error || 'Failed to send test email')
      window.alert(`Test email sent to ${form.testEmail}`)
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to send test email')
    } finally {
      setTesting(false)
    }
  }

  async function retryFailedCampaign(campaign: Campaign) {
    if (campaign.failed_count <= 0 || campaign.status === 'sending') return

    const confirmed = window.confirm(
      `Retry ${campaign.failed_count} failed recipient${campaign.failed_count === 1 ? '' : 's'} for "${campaign.subject}"?`
    )
    if (!confirmed) return

    setRetryingCampaignId(campaign.id)
    try {
      const res = await api.post<{ success: boolean; message?: string; error?: string }>(
        `/admin/messaging/campaigns/${campaign.id}/retry-failed`,
        {}
      )
      if (res.success === false) throw new Error(res.error || 'Failed to retry recipients')
      window.alert(res.message || 'Failed recipients retried')
      await fetchHistory()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Failed to retry recipients')
    } finally {
      setRetryingCampaignId(null)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <PageLayout
      icon={Mail}
      title="Messaging"
      actions={
        <button className="msg-action-btn" disabled={loadingHistory} onClick={fetchHistory}>
          <RefreshCw className={`msg-action-icon${loadingHistory ? ' msg-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      <div className="admin-msg">
        {/* Heading */}
        <div className="admin-msg__heading">
          <h1 className="admin-msg__title">Email Campaigns</h1>
          <p className="admin-msg__subtitle">Send targeted emails to your users, waitlist, or individual recipients</p>
        </div>

        {/* Compose Card */}
        <div className="admin-msg__compose-card">
          <div className="admin-msg__compose-header">
            <div className="admin-msg__compose-icon-wrap">
              <Send className="admin-msg__compose-icon-svg" />
            </div>
            <div>
              <h2 className="admin-msg__compose-title">Compose Email</h2>
              <p className="admin-msg__compose-desc">Preview, test, and send a styled campaign</p>
            </div>
          </div>

          <div className="admin-msg__compose-body">
            {/* Top row: audience + subject */}
            <div className="admin-msg__top-row">
              <div className="admin-msg__field">
                {source && <div className="admin-msg__audience-meta">
                  Filtering recipients from “{source.subject}” by the selected audience
                  <button type="button" className="admin-msg__retry-btn" onClick={() => selectAudience(form.audience === 'custom' ? 'all_users' : form.audience, null)}>Clear filter</button>
                </div>}
                <label className="admin-msg__label">Audience</label>
                <div className="admin-msg__audience-grid">
                  {audiences.map((opt) => (
                    <button
                      key={opt.value}
                      className={`admin-msg__audience-btn${form.audience === opt.value ? ' admin-msg__audience-btn--active' : ''}`}
                      onClick={() => selectAudience(opt.value)}
                    >
                      <opt.icon className="admin-msg__audience-icon" />
                      <span className="admin-msg__audience-label">{opt.label}</span>
                      <span className="admin-msg__audience-desc">{opt.desc}</span>
                    </button>
                  ))}
                </div>
                <div className="admin-msg__audience-meta">
                  {previewError ? (
                    <span className="admin-msg__audience-error">{previewError}</span>
                  ) : (
                    <span className="admin-msg__audience-count">
                      {deliverableCount} deliverable
                      {recipientPreview.suppressed_count > 0 && <> · {recipientPreview.suppressed_count} suppressed</>}
                    </span>
                  )}
                  <button className="admin-msg__count-btn" disabled={loadingPreview} onClick={fetchPreview}>
                    <RefreshCw className={`admin-msg__count-icon${loadingPreview ? ' msg-spin' : ''}`} />
                  </button>
                </div>
              </div>

            </div>
            <div ref={audienceHost} />

            {offerActive && <div ref={offerHost} key={form.audience} />}
            <EmailTemplateEditor
              body={form.body}
              subject={form.subject}
              preheader={form.preheader}
              audience={form.audience}
              offerBlock={offerBlock}
              onChange={(body, valid, metadata) => {
                setForm(current => ({ ...current, body, ...metadata }))
                setContentValid(valid)
              }}
            />
          </div>

          <div className="admin-msg__compose-footer">
            <div className="admin-msg__test">
              <input
                className="admin-msg__test-input"
                type="email"
                placeholder="Send test to..."
                value={form.testEmail}
                onChange={(e) => setField('testEmail', e.target.value)}
              />
              <button className="admin-msg__test-btn" disabled={!canSendTest || testing} onClick={sendTestCampaign}>
                {testing ? (
                  <Loader2 className="admin-msg__send-icon msg-spin" />
                ) : (
                  <Mail className="admin-msg__send-icon" />
                )}
                {testing ? 'Sending test...' : 'Send test'}
              </button>
            </div>
            <button className="admin-msg__send-btn" disabled={!canSend || sending} onClick={() => setShowConfirm(true)}>
              {sending ? (
                <Loader2 className="admin-msg__send-icon msg-spin" />
              ) : (
                <Send className="admin-msg__send-icon" />
              )}
              {sending ? 'Sending...' : 'Review email'}
            </button>
          </div>
        </div>

        {/* Campaign History */}
        <div className="admin-msg__history-card">
          <div className="admin-msg__history-header">
            <div className="admin-msg__history-header-left">
              <div className="admin-msg__history-icon-wrap">
                <Mail className="admin-msg__history-icon-svg" />
              </div>
              <div>
                <h2 className="admin-msg__history-title">Campaign History</h2>
                <p className="admin-msg__history-desc">Previously sent email campaigns</p>
              </div>
            </div>
          </div>

          {loadingHistory && campaigns.length === 0 && (
            <div className="admin-msg__loading">
              <Loader2 className="admin-msg__loading-icon msg-spin" />
              <p className="admin-msg__loading-text">Loading campaigns...</p>
            </div>
          )}

          {!loadingHistory && campaigns.length === 0 && (
            <div className="admin-msg__empty">
              <div className="admin-msg__empty-icon-wrap">
                <Mail className="admin-msg__empty-icon-svg" />
              </div>
              <p className="admin-msg__empty-text">No campaigns sent yet</p>
            </div>
          )}

          {campaigns.length > 0 && (
            <div className="admin-msg__table-scroll">
              <table className="admin-msg__table">
                <thead className="admin-msg__thead">
                  <tr>
                    <th className="admin-msg__th">Subject</th>
                    <th className="admin-msg__th">Audience</th>
                    <th className="admin-msg__th">Recipients</th>
                    <th className="admin-msg__th">Status</th>
                    <th className="admin-msg__th">Sent</th>
                    <th className="admin-msg__th">Actions</th>
                  </tr>
                </thead>
                <tbody className="admin-msg__tbody">
                  {campaigns.map((campaign) => (
                    <tr key={campaign.id} className="admin-msg__row">
                      <td className="admin-msg__td admin-msg__td--subject">{campaign.subject}</td>
                      <td className="admin-msg__td">
                        <span className="admin-msg__chip">{audienceLabel(campaign.audience)}</span>
                      </td>
                      <td className="admin-msg__td admin-msg__td--muted">
                        <div className="admin-msg__recipient-count">
                          <span>{campaign.recipient_count} total</span>
                          <span>
                            {campaign.sent_count} sent · {campaign.failed_count} failed
                          </span>
                        </div>
                      </td>
                      <td className="admin-msg__td">
                        <button className="admin-msg__retry-btn" onClick={() => openCampaignReport(campaign.id)}>Campaign analytics</button>
                        <span className={`admin-msg__status admin-msg__status--${campaign.status}`}>
                          {campaign.status}
                        </span>
                      </td>
                      <td className="admin-msg__td admin-msg__td--muted">{formatDate(campaign.sent_at)}</td>
                      <td className="admin-msg__td">
                        <button type="button" className="admin-msg__retry-btn" onClick={() => selectAudience(form.audience, campaign)}>Reuse recipients</button>
                        {campaign.failed_count > 0 && campaign.status !== 'sending' && (
                          <button
                            className="admin-msg__retry-btn"
                            disabled={retryingCampaignId === campaign.id}
                            onClick={() => retryFailedCampaign(campaign)}
                          >
                            <RefreshCw
                              className={`admin-msg__retry-icon${
                                retryingCampaignId === campaign.id ? ' msg-spin' : ''
                              }`}
                            />
                            Retry failed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Dialog */}
      {showConfirm && (
        <div className="msg-modal-overlay" onClick={() => setShowConfirm(false)}>
          <div
            className="msg-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Review email before sending"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="msg-modal__bar" />
            <div className="msg-modal__body">
              <div className="msg-modal__row">
                <div className="msg-modal__icon-wrap">
                  <Send className="msg-modal__icon" />
                </div>
                <div>
                  <h3 className="msg-modal__title">Review email before sending</h3>
                  <p className="msg-modal__sub">This will send emails to {confirmRecipientText}</p>
                </div>
              </div>
              <p className="msg-modal__desc">
                Subject: <span className="msg-modal__highlight">{form.subject}</span>
              </p>
              {recipientPreview.suppressed_count > 0 && (
                <p className="msg-modal__desc">
                  {recipientPreview.suppressed_count} suppressed email
                  {recipientPreview.suppressed_count === 1 ? '' : 's'} will be skipped.
                </p>
              )}
              {offerActive && <div dangerouslySetInnerHTML={{ __html: renderRecipientReview(selectedRecipients, offerSuppressed) }} />}
              <iframe
                title="Final email preview"
                sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                srcDoc={emailPreviewHtml}
                onLoad={(event) => styleEmailPreview(event.currentTarget)}
                className="admin-msg__final-preview"
              />
              <div className="msg-modal__actions">
                <button
                  className="msg-modal__btn msg-modal__btn--send"
                  disabled={!canSend || sending}
                  onClick={sendCampaign}
                >
                  Send Now
                </button>
                <button className="msg-modal__btn msg-modal__btn--cancel" onClick={() => setShowConfirm(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {report && (
        <div className="msg-modal-overlay" onClick={() => setReport(undefined)}>
          <div className="msg-modal" style={{ maxWidth: 1250 }} role="dialog" aria-modal="true" aria-label="Campaign analytics" onClick={event => event.stopPropagation()}>
            <div className="msg-modal__body">
              <h3 className="msg-modal__title">Campaign analytics</h3>
              {report.data ? <div ref={el => { if (el && report.data) mountCampaignReport(el, report.data) }} />
                : <p>{report.error ?? 'Loading results…'}</p>}
              <div className="msg-modal__actions">
                <button className="msg-modal__btn msg-modal__btn--cancel" onClick={() => openCampaignReport(report.id)}>Refresh</button>
                <button className="msg-modal__btn msg-modal__btn--cancel" onClick={() => setReport(undefined)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  )
}
