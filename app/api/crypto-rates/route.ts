import { NextResponse } from 'next/server';
import { CRYPTO_ASSETS, getFallbackCryptoRates, type CryptoSymbol } from '@/lib/crypto';

interface CachedRates {
  rates: Record<CryptoSymbol, number>;
  source: 'live' | 'fallback';
  updatedAt: string;
  ts: number;
}

const CACHE_TTL_MS = 60_000;

const globalForCryptoRates = globalThis as unknown as {
  __ffCryptoRatesCache?: CachedRates;
};

export async function GET() {
  const cached = globalForCryptoRates.__ffCryptoRatesCache;
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json(
      {
        rates: cached.rates,
        source: cached.source,
        updatedAt: cached.updatedAt,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  }

  const fallback = getFallbackCryptoRates();
  try {
    const ids = CRYPTO_ASSETS.map((a) => a.coingeckoId).join(',');
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd`,
      {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json' },
        next: { revalidate: 60 },
      },
    );

    if (!res.ok) {
      throw new Error(`CoinGecko responded with ${res.status}`);
    }

    const data = (await res.json()) as Record<string, { usd?: number }>;
    const rates: Record<CryptoSymbol, number> = { ...fallback };

    for (const asset of CRYPTO_ASSETS) {
      const liveUsd = data[asset.coingeckoId]?.usd;
      if (typeof liveUsd === 'number' && Number.isFinite(liveUsd) && liveUsd > 0) {
        rates[asset.symbol] = liveUsd;
      }
    }

    const entry: CachedRates = {
      rates,
      source: 'live',
      updatedAt: new Date().toISOString(),
      ts: Date.now(),
    };
    globalForCryptoRates.__ffCryptoRatesCache = entry;

    return NextResponse.json(
      { rates: entry.rates, source: entry.source, updatedAt: entry.updatedAt },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  } catch {
    const entry: CachedRates = cached ?? {
      rates: fallback,
      source: 'fallback',
      updatedAt: new Date().toISOString(),
      ts: Date.now() - (CACHE_TTL_MS - 15_000),
    };
    globalForCryptoRates.__ffCryptoRatesCache = entry;

    return NextResponse.json(
      { rates: entry.rates, source: entry.source, updatedAt: entry.updatedAt },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
