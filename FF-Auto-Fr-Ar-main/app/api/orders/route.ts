import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { orders, NewOrder, Order } from '@/db/schemas/orders';
import { desc, eq, like, or, sql } from 'drizzle-orm';
import { isBotUA } from '@/lib/anti-bot';

function saveOrderToMock(orderId: string, record: NewOrder, ip: string | null, ua: string | null) {
  const store = getMockStore().orders;
  const existing = store.get(orderId);
  const now = new Date();
  const fullOrder: Order = {
    id: orderId,
    playerId: record.playerId,
    diamonds: record.diamonds,
    packageId: record.packageId,
    priceUsd: record.priceUsd,
    currency: record.currency ?? 'USD',
    amountPaid: record.amountPaid ?? null,
    fullName: record.fullName ?? existing?.fullName ?? null,
    email: record.email ?? existing?.email ?? null,
    phone: record.phone ?? existing?.phone ?? null,
    country: record.country ?? existing?.country ?? null,
    cardLast4: record.cardLast4 ?? existing?.cardLast4 ?? null,
    cardType: record.cardType ?? existing?.cardType ?? null,
    status: record.status ?? 'pending',
    notes: record.notes ?? existing?.notes ?? null,
    ipAddress: existing?.ipAddress ?? ip,
    userAgent: existing?.userAgent ?? ua,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  store.set(orderId, fullOrder);
}

function listOrdersFromMock(page: number, limit: number, offset: number, search: string, status: string) {
  const q = search.toLowerCase();
  const filtered = Array.from(getMockStore().orders.values())
    .filter((o) => {
      if (status && o.status !== status) return false;
      if (q) {
        return (
          o.playerId.toLowerCase().includes(q) ||
          (o.fullName ?? '').toLowerCase().includes(q) ||
          (o.email ?? '').toLowerCase().includes(q) ||
          (o.phone ?? '').toLowerCase().includes(q) ||
          o.id.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const total = filtered.length;
  const rows = filtered.slice(offset, offset + limit);
  return { orders: rows, total, page, limit, pages: Math.ceil(total / limit) };
}

/* ─── POST: create or update an order (public — called from checkout flow) ─── */
export async function POST(req: NextRequest) {
  try {
    // Anti-Bot check
    if (isBotUA(req.headers.get('user-agent'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json() as Partial<NewOrder> & { id?: string };

    if (!body.playerId || !body.diamonds || !body.packageId || body.priceUsd === undefined) {
      return NextResponse.json({ error: 'missing required fields' }, { status: 400 });
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
            || req.headers.get('x-real-ip')
            || null;
    const ua = req.headers.get('user-agent') || null;

    const orderId = body.id || `FF-${Date.now()}`;

    const record: NewOrder = {
      id:         orderId,
      playerId:   body.playerId,
      diamonds:   body.diamonds,
      packageId:  body.packageId,
      priceUsd:   body.priceUsd,
      currency:   body.currency   ?? 'USD',
      amountPaid: body.amountPaid ?? null,
      fullName:   body.fullName   ?? null,
      email:      body.email      ?? null,
      phone:      body.phone      ?? null,
      country:    body.country    ?? null,
      cardLast4:  body.cardLast4  ?? null,
      cardType:   body.cardType   ?? null,
      status:     body.status     ?? 'pending',
      notes:      body.notes      ?? null,
      ipAddress:  ip,
      userAgent:  ua,
    };

    if (!isDatabaseConfigured()) {
      saveOrderToMock(orderId, record, ip, ua);
      return NextResponse.json({ success: true, orderId });
    }

    try {
      await db
        .insert(orders)
        .values(record)
        .onConflictDoUpdate({
          target: orders.id,
          set: {
            status:    record.status,
            fullName:  record.fullName,
            email:     record.email,
            phone:     record.phone,
            country:   record.country,
            cardLast4: record.cardLast4,
            cardType:  record.cardType,
            notes:     record.notes,
            updatedAt: new Date(),
          },
        });
    } catch (dbErr) {
      console.warn('[orders POST] Database unavailable — using in-memory fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      saveOrderToMock(orderId, record, ip, ua);
    }

    return NextResponse.json({ success: true, orderId });
  } catch (err) {
    console.error('orders POST error:', err);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}

/* ─── GET: list orders — protected by middleware JWT ─── */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const page   = Math.max(1, parseInt(searchParams.get('page')  || '1'));
  const limit  = Math.min(100, parseInt(searchParams.get('limit') || '50'));
  const offset = (page - 1) * limit;
  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';

  if (!isDatabaseConfigured()) {
    return NextResponse.json(listOrdersFromMock(page, limit, offset, search, status));
  }

  try {
    const conditions = [];
    if (search) {
      conditions.push(
        or(
          like(orders.playerId, `%${search}%`),
          like(orders.fullName,  `%${search}%`),
          like(orders.email,     `%${search}%`),
          like(orders.phone,     `%${search}%`),
          like(orders.id,        `%${search}%`),
        )
      );
    }
    if (status) {
      conditions.push(eq(orders.status, status as 'pending' | 'completed' | 'failed' | 'refunded'));
    }

    const whereClause = conditions.length > 0
      ? conditions.reduce((a, b) => sql`${a} AND ${b}`)
      : undefined;

    const [rows, countRows] = await Promise.all([
      whereClause
        ? db.select().from(orders).where(whereClause).orderBy(desc(orders.createdAt)).limit(limit).offset(offset)
        : db.select().from(orders).orderBy(desc(orders.createdAt)).limit(limit).offset(offset),
      whereClause
        ? db.select({ count: sql<number>`count(*)` }).from(orders).where(whereClause)
        : db.select({ count: sql<number>`count(*)` }).from(orders),
    ]);

    const total = Number(countRows[0]?.count || 0);
    return NextResponse.json({ orders: rows, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (dbErr) {
    console.warn('[orders GET] Database unavailable — using in-memory fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
    return NextResponse.json(listOrdersFromMock(page, limit, offset, search, status));
  }
}

/* ─── PATCH: update order status — protected by middleware JWT ─── */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json() as { id: string; status: string; notes?: string };
    if (!body.id || !body.status) {
      return NextResponse.json({ error: 'missing id or status' }, { status: 400 });
    }

    const updateMock = () => {
      const store = getMockStore().orders;
      const existing = store.get(body.id);
      if (existing) {
        store.set(body.id, {
          ...existing,
          status: body.status as 'pending' | 'completed' | 'failed' | 'refunded',
          notes: body.notes ?? null,
          updatedAt: new Date(),
        });
      }
    };

    if (!isDatabaseConfigured()) {
      updateMock();
      return NextResponse.json({ success: true });
    }

    try {
      await db.update(orders)
        .set({ status: body.status as 'pending' | 'completed' | 'failed' | 'refunded', notes: body.notes ?? null, updatedAt: new Date() })
        .where(eq(orders.id, body.id));
    } catch (dbErr) {
      console.warn('[orders PATCH] Database unavailable — using in-memory fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      updateMock();
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('orders PATCH error:', err);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}
