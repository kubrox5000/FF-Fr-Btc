import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { settings } from '@/db/schemas/settings';
import { eq } from 'drizzle-orm';
import { DEFAULT_CRYPTO_WALLETS, type CryptoWalletSetting } from '@/lib/crypto';

export interface TelegramAccount {
  botToken: string;
  chatId: string;
  label: string;
}

export interface SiteSettings {
  fbPixelId: string;
  googleAdsId: string;
  googleAdsConversionLabel: string;
  googleTagId: string;
  tiktokPixelId: string;
  telegramAccounts: TelegramAccount[];
  siteName: string;
  logoUrl: string;
  logoEmoji: string;
  copyrightText: string;
  whatsapp: string;
  phone: string;
  email: string;
  address: string;
  workingHours: string;
  resendApiKey: string;
  emailFrom: string;
  stripeSecretKey: string;
  facebookUrl: string;
  instagramUrl: string;
  cardEnabled: boolean;
  cryptoEnabled: boolean;
  disabledPackageIds: string[];
  cryptoWallets: CryptoWalletSetting[];
}

export const DEFAULTS: SiteSettings = {
  fbPixelId: '',
  googleAdsId: '',
  googleAdsConversionLabel: '',
  googleTagId: '',
  tiktokPixelId: '',
  telegramAccounts: [{ botToken: '', chatId: '', label: 'الحساب الرئيسي' }],
  siteName: 'FF Diamond',
  logoUrl: '',
  logoEmoji: '💎',
  copyrightText: '',
  whatsapp: '13397463729',
  phone: '+1 339 746 3729',
  email: 'support@ffdiamond.com',
  address: '3215 Tenmile, Norfolk, VA 23513, United States',
  workingHours: 'Sun – Fri: 9:00 AM – 10:00 PM',
  resendApiKey: '',
  emailFrom: '',
  stripeSecretKey: '',
  facebookUrl: '',
  instagramUrl: '',
  cardEnabled: true,
  cryptoEnabled: true,
  disabledPackageIds: [],
  cryptoWallets: DEFAULT_CRYPTO_WALLETS,
};

const SETTINGS_KEY = 'site_config';
const PASSWORD_KEY = 'admin_password';
const SETTINGS_CACHE_TTL = 60_000;
const DATA_DIR = path.join(process.cwd(), '.data');
const SETTINGS_FILE = path.join(DATA_DIR, 'site-settings.json');

const globalForSettingsCache = globalThis as unknown as {
  __ffSettingsCache?: { data: SiteSettings; ts: number };
};

export function invalidateSettingsCache() {
  globalForSettingsCache.__ffSettingsCache = undefined;
}

function readSettingsFromFile(): string | undefined {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      return fs.readFileSync(SETTINGS_FILE, 'utf8');
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

function writeSettingsToFile(serialized: string): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${SETTINGS_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, serialized, 'utf8');
    fs.renameSync(tmpFile, SETTINGS_FILE);
  } catch {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(SETTINGS_FILE, serialized, 'utf8');
    } catch {
      /* ignore if filesystem is read-only */
    }
  }
}

function parseSiteSettings(raw: string | undefined): SiteSettings {
  if (!raw) return { ...DEFAULTS };
  try {
    const parsed = JSON.parse(raw) as Partial<SiteSettings>;

    // backward compat — upgrade old single-account format
    if (!parsed.telegramAccounts) {
      const legacy = parsed as unknown as { telegramBotToken?: string; telegramChatId?: string };
      parsed.telegramAccounts = [{
        botToken: legacy.telegramBotToken ?? '',
        chatId:   legacy.telegramChatId   ?? '',
        label:    'الحساب الرئيسي',
      }];
    }
    if (!Array.isArray(parsed.cryptoWallets) || parsed.cryptoWallets.length === 0) {
      parsed.cryptoWallets = DEFAULT_CRYPTO_WALLETS;
    }
    return {
      ...DEFAULTS,
      ...parsed,
      cardEnabled: typeof parsed.cardEnabled === 'boolean' ? parsed.cardEnabled : true,
      cryptoEnabled: typeof parsed.cryptoEnabled === 'boolean' ? parsed.cryptoEnabled : true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

/* ── read all settings (DB when configured, durable JSON file fallback otherwise) ── */
export async function readSettingsFromDb(): Promise<SiteSettings> {
  if (!isDatabaseConfigured()) {
    // Always read latest from disk fallback so separate Next.js workers/routes never drift
    const raw = readSettingsFromFile() ?? getMockStore().settings.get(SETTINGS_KEY);
    const data = parseSiteSettings(raw);
    if (raw) {
      getMockStore().settings.set(SETTINGS_KEY, raw);
    }
    return data;
  }

  const cached = globalForSettingsCache.__ffSettingsCache;
  if (cached && Date.now() - cached.ts < SETTINGS_CACHE_TTL) {
    return cached.data;
  }

  let data: SiteSettings;
  try {
    const row = await db
      .select()
      .from(settings)
      .where(eq(settings.key, SETTINGS_KEY))
      .limit(1);
    const raw = row[0]?.value ?? readSettingsFromFile() ?? getMockStore().settings.get(SETTINGS_KEY);
    data = parseSiteSettings(raw);
  } catch {
    const raw = readSettingsFromFile() ?? getMockStore().settings.get(SETTINGS_KEY);
    data = parseSiteSettings(raw);
  }
  globalForSettingsCache.__ffSettingsCache = { data, ts: Date.now() };
  return data;
}

/* ── write all settings (DB + durable JSON file fallback + memory mirror) ── */
export async function writeSettingsToDb(data: SiteSettings): Promise<void> {
  const serialized = JSON.stringify(data);
  globalForSettingsCache.__ffSettingsCache = { data, ts: Date.now() };
  getMockStore().settings.set(SETTINGS_KEY, serialized);
  writeSettingsToFile(serialized);

  if (!isDatabaseConfigured()) {
    return;
  }
  try {
    await db
      .insert(settings)
      .values({ key: SETTINGS_KEY, value: serialized, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: serialized, updatedAt: new Date() },
      });
  } catch {
    // Already persisted to .data/site-settings.json & memory fallback
  }
}

/* ── read admin password from DB ── */
export async function getAdminPasswordFromDb(): Promise<string> {
  if (!isDatabaseConfigured()) {
    return getMockStore().settings.get(PASSWORD_KEY) ?? 'admin123';
  }
  try {
    const row = await db
      .select()
      .from(settings)
      .where(eq(settings.key, PASSWORD_KEY))
      .limit(1);
    return row[0]?.value ?? getMockStore().settings.get(PASSWORD_KEY) ?? 'admin123';
  } catch {
    return getMockStore().settings.get(PASSWORD_KEY) ?? 'admin123';
  }
}

/* ── write admin password to DB ── */
export async function setAdminPasswordInDb(password: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    getMockStore().settings.set(PASSWORD_KEY, password);
    return;
  }
  try {
    await db
      .insert(settings)
      .values({ key: PASSWORD_KEY, value: password, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: password, updatedAt: new Date() },
      });
  } catch {
    getMockStore().settings.set(PASSWORD_KEY, password);
  }
}
