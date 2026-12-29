'use client';

import type { CryptoWalletSetting } from '@/lib/crypto';

export interface PublicSiteSettings {
  fbPixelId?: string;
  googleAdsId?: string;
  googleAdsConversionLabel?: string;
  googleTagId?: string;
  tiktokPixelId?: string;
  siteName?: string;
  logoUrl?: string;
  logoEmoji?: string;
  copyrightText?: string;
  whatsapp?: string;
  phone?: string;
  email?: string;
  address?: string;
  workingHours?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  cardEnabled?: boolean;
  cryptoEnabled?: boolean;
  disabledPackageIds?: string[];
  cryptoWallets?: CryptoWalletSetting[];
}

const CLIENT_TTL_MS = 10_000;

let cachedSettings: PublicSiteSettings | null = null;
let cachedAt = 0;
let inflight: Promise<PublicSiteSettings | null> | null = null;

/**
 * Deduplicated client fetcher for /api/settings.
 * Collapses simultaneous requests from Navbar, OrderForm, Pixels, and Checkout
 * into a single HTTP request while still bypassing browser/CDN cache via no-store.
 */
export function getClientSettings(forceRefresh = false): Promise<PublicSiteSettings | null> {
  if (!forceRefresh && cachedSettings && Date.now() - cachedAt < CLIENT_TTL_MS) {
    return Promise.resolve(cachedSettings);
  }
  if (!forceRefresh && inflight) {
    return inflight;
  }

  inflight = fetch('/api/settings', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) throw new Error('settings fetch failed');
      const data = (await res.json()) as PublicSiteSettings;
      cachedSettings = data;
      cachedAt = Date.now();
      return data;
    })
    .catch(() => cachedSettings)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Clear cached public settings (call after saving changes in Dashboard). */
export function invalidateClientSettings(): void {
  cachedSettings = null;
  cachedAt = 0;
  inflight = null;
}
