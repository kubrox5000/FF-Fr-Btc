import { NextRequest, NextResponse } from 'next/server';
import { getRawClient, getActiveDbUrl, getMockStore, isDatabaseConfigured } from '@/db/connection';
import { db } from '@/db';
import { orders } from '@/db/schemas/orders';
import { settings } from '@/db/schemas/settings';
import { sql } from 'drizzle-orm';

/* ── helper: create tables if not exist (raw client, no Drizzle for DDL) ── */
async function ensureSchema() {
  const raw = getRawClient();
  await raw`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY, value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await raw`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, player_id TEXT NOT NULL,
      diamonds INTEGER NOT NULL DEFAULT 0, package_id TEXT NOT NULL DEFAULT '',
      price_usd NUMERIC(10,2) NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'USD',
      amount_paid NUMERIC(10,2), full_name TEXT, email TEXT, phone TEXT,
      country TEXT, card_last4 TEXT, card_type TEXT,
      status TEXT NOT NULL DEFAULT 'pending', notes TEXT, ip_address TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

function getMockDbStats() {
  const store = getMockStore();
  return {
    success: true,
    maskedUrl: getActiveDbUrl(),
    host: 'In-Memory Mock (no active DB)',
    dbSize: '0 MB (in-memory)',
    ordersCount: store.orders.size,
    settingsCount: store.settings.size,
    tables: [
      { table_name: 'orders', total_size: 'in-memory', row_count: String(store.orders.size) },
      { table_name: 'settings', total_size: 'in-memory', row_count: String(store.settings.size) },
    ],
    plan: { storage: 'In-Memory', compute: 'Local Node.js', connections: 'mock', price: 'Free' },
  };
}

/* ── GET: DB info + stats ── */
export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(getMockDbStats());
  }

  try {
    await ensureSchema();

    const [ordersCount]   = await db.select({ count: sql<number>`count(*)` }).from(orders);
    const [settingsCount] = await db.select({ count: sql<number>`count(*)` }).from(settings);

    const [sizeRow] = await db.execute<{ db_size: string }>(
      sql`SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size`
    );
    const tableSizes = await db.execute<{ table_name: string; total_size: string; row_count: string }>(
      sql`
        SELECT relname AS table_name,
               pg_size_pretty(pg_total_relation_size(relid)) AS total_size,
               n_live_tup::text AS row_count
        FROM   pg_stat_user_tables
        ORDER  BY pg_total_relation_size(relid) DESC
      `
    );

    return NextResponse.json({
      success: true,
      maskedUrl: getActiveDbUrl(),
      host: getActiveDbUrl(),
      dbSize:        (sizeRow as unknown as { db_size: string }).db_size,
      ordersCount:   Number(ordersCount.count),
      settingsCount: Number(settingsCount.count),
      tables:        tableSizes,
      plan: { storage: '512 MB', compute: '0.25 vCPU', connections: 'pooled', price: 'Free' },
    });
  } catch (err) {
    console.warn('DB info unavailable, returning mock stats:', err);
    return NextResponse.json(getMockDbStats());
  }
}

/* ── PATCH: test a candidate DATABASE_URL (no filesystem writes) ── */
export async function PATCH(req: NextRequest) {
  try {
    const { databaseUrl } = await req.json() as { databaseUrl: string };

    if (!databaseUrl || !databaseUrl.startsWith('postgres')) {
      return NextResponse.json({ success: false, error: 'رابط قاعدة البيانات غير صالح' }, { status: 400 });
    }

    // Test connection before giving instructions
    const postgres = (await import('postgres')).default;
    const isExternal = /neon\.tech|supabase|amazonaws|render\.com|railway\.app/i.test(databaseUrl);
    const testClient = postgres(databaseUrl, {
      max: 1, connect_timeout: 10,
      ssl: isExternal ? 'require' : false,
    });
    try {
      await testClient`SELECT 1`;
    } catch {
      await testClient.end();
      return NextResponse.json({ success: false, error: 'فشل الاتصال بقاعدة البيانات — تحقق من الرابط' }, { status: 400 });
    }
    await testClient.end();

    return NextResponse.json({
      success: true,
      message:
        'الاتصال ناجح ✅ — أضف DATABASE_URL في متغيرات البيئة ثم أعد تشغيل الخادم لتطبيق التغيير.',
    });
  } catch (err) {
    console.error('DB URL test error:', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}

/* ── DELETE: wipe all orders ── */
export async function DELETE(req: NextRequest) {
  const { confirm } = await req.json() as { confirm: string };
  if (confirm !== 'DELETE ALL ORDERS') {
    return NextResponse.json({ success: false, error: 'نص التأكيد غير صحيح' }, { status: 400 });
  }
  if (!isDatabaseConfigured()) {
    getMockStore().orders.clear();
    return NextResponse.json({ success: true });
  }
  try {
    await db.delete(orders);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
