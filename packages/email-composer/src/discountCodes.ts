export interface CampaignCode {
  unclaimed?: boolean
  recipient_email?: string | null
  send_status?: string | null
}

interface Discount extends CampaignCode {
  code: string
  name: string | null
  is_active: boolean
  redeem_by: string | null
  max_redemptions: number | null
  redemption_count: number
  allowed_tiers: string[]
}

export function codeStatus(code: Discount) {
  if (code.max_redemptions && code.redemption_count >= code.max_redemptions) return 'Redeemed'
  if (code.redeem_by && Date.parse(code.redeem_by) < Date.now()) return 'Expired'
  if (code.unclaimed) return code.send_status === 'failed' ? 'Failed' : code.send_status === 'pending' ? 'Pending' : 'Unclaimed'
  return code.is_active ? 'Active' : 'Inactive'
}

export const codeStatuses = ['Active', 'Unclaimed', 'Redeemed', 'Expired', 'Inactive', 'Pending', 'Failed']

export function filterCodes<T extends Discount>(codes: T[], filters: {search: string; status: string | null; tier: string | null}) {
  const term = filters.search.trim().toLowerCase()
  return codes.filter(code =>
    (!filters.status || codeStatus(code) === filters.status) &&
    (!filters.tier || code.allowed_tiers?.includes(filters.tier)) &&
    (!term || [code.code, code.name, code.recipient_email].some(field => field?.toLowerCase().includes(term))))
}

export function calculateStats(codes: Discount[]) {
  return {
    total: codes.length,
    active: codes.filter(code => codeStatus(code) === 'Active').length,
    unclaimed: codes.filter(code => codeStatus(code) === 'Unclaimed').length,
    redemptions: codes.reduce((sum, code) => sum + code.redemption_count, 0),
  }
}
