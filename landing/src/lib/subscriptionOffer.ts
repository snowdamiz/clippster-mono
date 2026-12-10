const storageKey = 'clippster_subscription_offer'
export function offerCode(value: string | null) {
  return value && /^[A-Za-z0-9-]{1,128}$/.test(value) ? value.toUpperCase() : null
}
export function rememberOffer(value: string | null) {
  const code = offerCode(value)
  if (code) {
    try {
      sessionStorage.setItem(storageKey, code)
    } catch {
      /* Storage may be unavailable in private browser contexts. */
    }
  }
  return code
}
export function savedOffer() {
  try {
    return offerCode(sessionStorage.getItem(storageKey))
  } catch {
    return null
  }
}
export function clearOffer() {
  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    /* No saved offer to clear. */
  }
}
export function offerBillingPath() {
  const code = savedOffer()
  return code ? `/account/billing?promo=${encodeURIComponent(code)}` : null
}
