import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { orders } from '@/db/schemas/orders';
import { eq, or } from 'drizzle-orm';

function findInMock(query: string) {
  return Array.from(getMockStore().orders.values())
    .filter((o) => o.id === query || o.playerId === query)
    .slice(0, 10)
    .map((o) => ({
      id: o.id,
      playerId: o.playerId,
      diamonds: o.diamonds,
      packageId: o.packageId,
      status: o.status,
      currency: o.currency,
      amountPaid: o.amountPaid,
      priceUsd: o.priceUsd,
      fullName: o.fullName,
      notes: o.notes,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    }));
}

/* Public endpoint — returns only safe fields (no card details, no IP) */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get('q') || '').trim();

  if (!query || query.length < 3) {
    return NextResponse.json({ error: 'invalid_query' }, { status: 400 });
  }

  try {
    if (!isDatabaseConfigured()) {
      const rows = findInMock(query);
      if (rows.length === 0) return NextResponse.json({ found: false });
      return NextResponse.json({ found: true, orders: rows });
    }

    // search by order ID or player ID
    try {
      const rows = await db
        .select({
          id:        orders.id,
          playerId:  orders.playerId,
          diamonds:  orders.diamonds,
          packageId: orders.packageId,
          status:    orders.status,
          currency:  orders.currency,
          amountPaid: orders.amountPaid,
          priceUsd:  orders.priceUsd,
          fullName:  orders.fullName,
          notes:     orders.notes,
          createdAt: orders.createdAt,
          updatedAt: orders.updatedAt,
        })
        .from(orders)
        .where(
          or(
            eq(orders.id,       query),
            eq(orders.playerId, query),
          )
        )
        .limit(10);

      if (rows.length === 0) {
        return NextResponse.json({ found: false });
      }
      return NextResponse.json({ found: true, orders: rows });
    } catch (dbErr) {
      console.warn('[track GET] Database unavailable — using in-memory fallback:', dbErr instanceof Error ? dbErr.message : dbErr);
      const rows = findInMock(query);
      if (rows.length === 0) return NextResponse.json({ found: false });
      return NextResponse.json({ found: true, orders: rows });
    }
  } catch (err) {
    console.error('track GET error:', err);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
