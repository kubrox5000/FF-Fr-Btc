import 'server-only';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { settings } from '@/db/schemas/settings';
import { eq } from 'drizzle-orm';

export interface TelegramAccount {
  botToken: string;
  chatId: string;
  label: string;
}

export interface SiteSettings {
  fbPixelId: string;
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
}

export const DEFAULTS: SiteSettings = {
  fbPixelId: '',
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
};

const SETTINGS_KEY = 'site_config';
const PASSWORD_KEY = 'admin_password';
const SETTINGS_CACHE_TTL = 60_000;

const globalForSettingsCache = globalThis as unknown as {
  __ffSettingsCache?: { data: SiteSettings; ts: number };
};

export function invalidateSettingsCache() {
  globalForSettingsCache.__ffSettingsCache = undefined;
}

function parseSiteSettings(raw: string | undefined): SiteSettings {
  if (!raw) return DEFAULTS;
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
  return { ...DEFAULTS, ...parsed };
}

/* ── read all settings from DB (cached 60s) ── */
export async function readSettingsFromDb(): Promise<SiteSettings> {
  const cached = globalForSettingsCache.__ffSettingsCache;
  if (cached && Date.now() - cached.ts < SETTINGS_CACHE_TTL) {
    return cached.data;
  }

  let data: SiteSettings;
  if (!isDatabaseConfigured()) {
    data = parseSiteSettings(getMockStore().settings.get(SETTINGS_KEY));
  } else {
    try {
      const row = await db
        .select()
        .from(settings)
        .where(eq(settings.key, SETTINGS_KEY))
        .limit(1);
      data = parseSiteSettings(row[0]?.value);
    } catch {
      data = parseSiteSettings(getMockStore().settings.get(SETTINGS_KEY));
    }
  }
  globalForSettingsCache.__ffSettingsCache = { data, ts: Date.now() };
  return data;
}

/* ── write all settings to DB ── */
export async function writeSettingsToDb(data: SiteSettings): Promise<void> {
  const serialized = JSON.stringify(data);
  globalForSettingsCache.__ffSettingsCache = { data, ts: Date.now() };
  if (!isDatabaseConfigured()) {
    getMockStore().settings.set(SETTINGS_KEY, serialized);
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
    getMockStore().settings.set(SETTINGS_KEY, serialized);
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
