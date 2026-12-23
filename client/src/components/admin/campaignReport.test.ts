import { describe, expect, it } from 'vitest';
import { parseHTML } from 'linkedom';
import { mountCampaignReport, type CampaignReport } from '../../../../packages/email-composer/src/campaignReport';
import { calculateStats, codeStatus, filterCodes } from '../../../../packages/email-composer/src/discountCodes';

const timestamp = '2026-12-22T20:55:00Z';
const recipient: CampaignReport['recipients'][number] = {
  email: 'recipient@example.com', status: 'sent', code: null, error: null, sent_at: timestamp, tracked: false,
  delivered_at: null, bounced_at: null, complained_at: null, first_opened_at: null, last_opened_at: null,
  open_count: 0, clicks: [], signed_up_at: null, purchased_at: null, revenue_usd: null, redeemed_at: null,
};

describe('shared campaign report', () => {
  it('filters and pages recipients, counts unique opens, and escapes event content', () => {
    const { document } = parseHTML('<html><body><div></div></body></html>');
    const host = document.querySelector('div')!;
    const recipients = Array.from({ length: 2629 }, (_, index) => ({
      ...recipient, email: `recipient${index}@example.com`, tracked: true, delivered_at: timestamp,
    }));
    Object.assign(recipients[2628], { code: 'CLIP-ABC', open_count: 3, first_opened_at: timestamp,
      last_opened_at: timestamp, clicks: [{ at: timestamp, destination: '<img src=x>' }],
      signed_up_at: timestamp, purchased_at: timestamp, revenue_usd: '15.00' });
    mountCampaignReport(host, { recipients, window_days: 30, redeemed_count: 0 });
    expect(host.querySelectorAll('tbody tr')).toHaveLength(50);
    host.querySelector<HTMLButtonElement>('[data-next]')!.click();
    expect(host.querySelector('tbody')!.textContent).toContain('recipient50@');
    for (const name of ['Opened', 'Clicked', 'Signed up', 'Purchased']) {
      const button = host.querySelector<HTMLButtonElement>(`[data-segment="${name}"]`)!;
      expect(button.querySelector('strong')!.textContent).toMatch(/^1\b/);
      button.click();
      expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
      expect(host.querySelector('tbody')!.textContent).toContain('recipient2628@');
    }
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toContain('$15.00');
  });

  it('keeps historical engagement unknown', () => {
    const host = parseHTML('<div></div>').document.querySelector('div')!;
    mountCampaignReport(host, { recipients: [recipient], window_days: 30, redeemed_count: 0 });
    expect(host.querySelector('[data-segment="Opened"] strong')!.textContent).toBe('—');
  });

  it('keeps generated codes searchable and separates exhausted codes from active codes', () => {
    const code = { code: 'CLIP-1', name: 'Fall', recipient_email: 'TEST@example.com', send_status: 'sent',
      unclaimed: true, is_active: false, allowed_tiers: ['creator'], redeem_by: null, max_redemptions: 1, redemption_count: 0 };
    const issued = { ...code, unclaimed: false, is_active: true };
    const codes = [code, issued, { ...issued, redemption_count: 1 }];
    expect(filterCodes(codes, { search: 'test@', status: 'Unclaimed', tier: 'creator' })).toEqual([code]);
    expect(calculateStats(codes)).toEqual({ total: 3, unclaimed: 1, active: 1, redemptions: 1 });
    expect(codeStatus({ ...code, redeem_by: '2000-01-01' })).toBe('Expired');
    expect(codeStatus({ ...code, send_status: 'failed' })).toBe('Failed');
  });
});
