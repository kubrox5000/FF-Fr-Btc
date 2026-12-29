import { NextRequest, NextResponse } from 'next/server';
import {
  readSettingsFromDb,
  writeSettingsToDb,
  DEFAULTS,
  type SiteSettings,
  type TelegramAccount,
} from '@/lib/settings-db';
import { CRYPTO_ASSETS, DEFAULT_CRYPTO_WALLETS, type CryptoWalletSetting } from '@/lib/crypto';
import { DIAMOND_PACKAGES } from '@/lib/packages';

// Re-export SiteSettings + TelegramAccount so existing imports don't break
export type { SiteSettings, TelegramAccount };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Legacy helper — kept for any remaining imports (now reads from DB)
export async function readSettings(): Promise<SiteSettings> {
  return readSettingsFromDb();
}

function maskToken(token: string): string {
  if (!token) return '';
  return token.slice(0, 10) + '••••••••';
}

function extractMetaPixelId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  const initMatch = input.match(/fbq\s*\(\s*['"]init['"]\s*,\s*['"](\d{5,20})['"]/i);
  if (initMatch) return initMatch[1];
  const imgMatch = input.match(/[?&]id=(\d{5,20})/i);
  if (imgMatch) return imgMatch[1];
  if (/^\d{5,20}$/.test(input)) return input;
  return '';
}

function extractGoogleAdsId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  const match = input.match(/\b(AW-\d{6,15})\b/i);
  return match ? match[1].toUpperCase() : '';
}

function extractGoogleAdsLabel(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  const sendToMatch = input.match(/AW-\d{6,15}\/([A-Za-z0-9_-]{4,40})/i);
  if (sendToMatch) return sendToMatch[1];
  const cleaned = input.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  return cleaned.length >= 4 ? cleaned : '';
}

function extractGoogleTagId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  const match = input.match(/\b((?:G|GT|GTM)-[A-Z0-9]{4,16})\b/i);
  return match ? match[1].toUpperCase() : '';
}

function extractTikTokPixelId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  const loadMatch = input.match(/ttq\.load\s*\(\s*['"]([A-Za-z0-9]{10,32})['"]/i);
  if (loadMatch) return loadMatch[1].toUpperCase();
  if (/^[A-Za-z0-9]{10,32}$/.test(input)) return input.toUpperCase();
  return '';
}

export async function GET() {
  const s = await readSettingsFromDb();
  return NextResponse.json({
    fbPixelId:     s.fbPixelId,
    googleAdsId:   s.googleAdsId ?? '',
    googleAdsConversionLabel: s.googleAdsConversionLabel ?? '',
    googleTagId:   s.googleTagId ?? '',
    tiktokPixelId: s.tiktokPixelId ?? '',
    siteName:      s.siteName,
    logoUrl:       s.logoUrl,
    logoEmoji:     s.logoEmoji,
    copyrightText: s.copyrightText,
    whatsapp:      s.whatsapp,
    phone:         s.phone,
    email:         s.email,
    address:       s.address,
    workingHours:  s.workingHours,
    resendApiKey:  maskToken(s.resendApiKey),
    emailFrom:     s.emailFrom,
    stripeSecretKey: maskToken(s.stripeSecretKey),
    telegramAccounts: s.telegramAccounts.map(a => ({
      label:    a.label,
      chatId:   a.chatId,
      botToken: maskToken(a.botToken),
    })),
    facebookUrl:  s.facebookUrl,
    instagramUrl: s.instagramUrl,
    cardEnabled: s.cardEnabled ?? true,
    cryptoEnabled: s.cryptoEnabled ?? true,
    disabledPackageIds: Array.isArray(s.disabledPackageIds)
      ? s.disabledPackageIds.filter((id): id is string => typeof id === 'string' && DIAMOND_PACKAGES.some(p => p.id === id))
      : [],
    cryptoWallets: Array.isArray(s.cryptoWallets) && s.cryptoWallets.length > 0
      ? s.cryptoWallets
      : DEFAULT_CRYPTO_WALLETS,
  }, {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as Partial<SiteSettings> & {
      telegramAccounts?: Array<{ botToken: string; chatId: string; label: string }>;
    };
    const current = await readSettingsFromDb();

    // Merge accounts — preserve real token if masked value sent back
    const incoming = body.telegramAccounts ?? current.telegramAccounts;
    const merged: TelegramAccount[] = incoming.map((acc, i) => ({
      label:    acc.label    || `الحساب ${i + 1}`,
      chatId:   acc.chatId   ?? current.telegramAccounts[i]?.chatId   ?? '',
      botToken: acc.botToken?.includes('••')
        ? (current.telegramAccounts[i]?.botToken ?? '')
        : (acc.botToken ?? current.telegramAccounts[i]?.botToken ?? ''),
    }));

    const updated: SiteSettings = {
      fbPixelId:        body.fbPixelId !== undefined ? extractMetaPixelId(body.fbPixelId) : current.fbPixelId,
      googleAdsId:      body.googleAdsId !== undefined ? extractGoogleAdsId(body.googleAdsId) : (current.googleAdsId ?? ''),
      googleAdsConversionLabel: body.googleAdsConversionLabel !== undefined ? extractGoogleAdsLabel(body.googleAdsConversionLabel) : (current.googleAdsConversionLabel ?? ''),
      googleTagId:      body.googleTagId !== undefined ? extractGoogleTagId(body.googleTagId) : (current.googleTagId ?? ''),
      tiktokPixelId:    body.tiktokPixelId !== undefined ? extractTikTokPixelId(body.tiktokPixelId) : (current.tiktokPixelId ?? ''),
      telegramAccounts: merged,
      siteName:      (body.siteName  ?? current.siteName)  || DEFAULTS.siteName,
      logoUrl:       body.logoUrl    ?? current.logoUrl,
      logoEmoji:     (body.logoEmoji ?? current.logoEmoji) || '💎',
      copyrightText: body.copyrightText ?? current.copyrightText,
      whatsapp:      body.whatsapp     ?? current.whatsapp,
      phone:         body.phone        ?? current.phone,
      email:         body.email        ?? current.email,
      address:       body.address      ?? current.address,
      workingHours:  body.workingHours  ?? current.workingHours,
      resendApiKey: (body.resendApiKey ?? '').includes('••')
        ? current.resendApiKey
        : (body.resendApiKey ?? current.resendApiKey),
      emailFrom:     body.emailFrom    ?? current.emailFrom,
      stripeSecretKey: (body.stripeSecretKey ?? '').includes('••')
        ? current.stripeSecretKey
        : (body.stripeSecretKey ?? current.stripeSecretKey),
      facebookUrl:  body.facebookUrl  ?? current.facebookUrl,
      instagramUrl: body.instagramUrl ?? current.instagramUrl,
      cardEnabled: typeof body.cardEnabled === 'boolean'
        ? body.cardEnabled
        : (current.cardEnabled ?? true),
      cryptoEnabled: typeof body.cryptoEnabled === 'boolean'
        ? body.cryptoEnabled
        : (current.cryptoEnabled ?? true),
      disabledPackageIds: Array.isArray(body.disabledPackageIds)
        ? Array.from(
            new Set(
              body.disabledPackageIds.filter(
                (id): id is string =>
                  typeof id === 'string' && DIAMOND_PACKAGES.some(p => p.id === id)
              )
            )
          )
        : (current.disabledPackageIds ?? []),
      cryptoWallets: Array.isArray(body.cryptoWallets)
        ? body.cryptoWallets
            .filter((w): w is CryptoWalletSetting =>
              Boolean(w && typeof w.id === 'string' && CRYPTO_ASSETS.some(a => a.symbol === w.symbol))
            )
            .map((w) => ({
              id: w.id.trim().slice(0, 40),
              symbol: w.symbol,
              networkId: String(w.networkId || '').trim().slice(0, 20),
              address: String(w.address || '').trim().slice(0, 160),
              memo: w.memo ? String(w.memo).trim().slice(0, 64) : undefined,
              enabled: Boolean(w.enabled),
            }))
        : (current.cryptoWallets ?? DEFAULT_CRYPTO_WALLETS),
    };

    await writeSettingsToDb(updated);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Settings save error:', err);
    return NextResponse.json({ success: false, error: 'Failed to save' }, { status: 500 });
  }
}
