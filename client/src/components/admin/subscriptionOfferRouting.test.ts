import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearOffer, offerBillingPath, rememberOffer, savedOffer } from '../../../../landing/src/lib/subscriptionOffer';
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
});
afterEach(() => vi.unstubAllGlobals());
it('retains an offer through signup, email verification and the Google callback', () => {
  rememberOffer('start-123');
  expect(savedOffer()).toBe('START-123');
  rememberOffer(null);
  expect(offerBillingPath()).toBe('/account/billing?promo=START-123');
  clearOffer();
  expect(offerBillingPath()).toBeNull();
});
it('does not allow a supplied offer to become an arbitrary redirect', () => {
  expect(rememberOffer('https://example.com')).toBeNull();
  expect(offerBillingPath()).toBeNull();
});
