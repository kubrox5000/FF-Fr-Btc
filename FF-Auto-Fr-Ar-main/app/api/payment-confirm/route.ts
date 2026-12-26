import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { readSettings } from '@/app/api/settings/route';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { orders } from '@/db/schemas/orders';
import { eq } from 'drizzle-orm';

interface ConfirmRecord {
  orderId: string;
  token: string;
  confirmed: boolean;
  confirmedAt?: number;
  createdAt: number;
  details?: {
    playerId?: string;
    diamonds?: number;
    packagePrice?: string;
    fullName?: string;
    phone?: string;
    email?: string;
    cardLast4?: string;
  };
}

const globalForConfirm = globalThis as unknown as {
  __ffPaymentConfirmStore?: Map<string, ConfirmRecord>;
};

function getConfirmStore(): Map<string, ConfirmRecord> {
  if (!globalForConfirm.__ffPaymentConfirmStore) {
    globalForConfirm.__ffPaymentConfirmStore = new Map<string, ConfirmRecord>();
  }
  return globalForConfirm.__ffPaymentConfirmStore;
}

function getSecret(): string {
  return process.env.JWT_SECRET || 'fallback-dev-secret-change-in-production';
}

function signOrderToken(orderId: string): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(`confirm:${orderId}`)
    .digest('hex')
    .slice(0, 32);
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveBaseUrl(req: NextRequest): string {
  const origin = req.headers.get('origin');
  if (origin && /^https?:\/\//i.test(origin)) {
    return origin.replace(/\/$/, '');
  }
  const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const forwardedProto = req.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return req.nextUrl.origin;
}

/* ─── POST: create confirmation link & send to Telegram support ─── */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      orderId?: string;
      playerId?: string;
      diamonds?: number;
      packagePrice?: string;
      fullName?: string;
      phone?: string;
      email?: string;
      cardLast4?: string;
      currencySymbol?: string;
      zeroAmount?: string;
    };

    const orderId = body.orderId?.trim();
    if (!orderId) {
      return NextResponse.json({ error: 'Missing orderId' }, { status: 400 });
    }

    const token = signOrderToken(orderId);
    const store = getConfirmStore();
    const existing = store.get(orderId);

    const record: ConfirmRecord = {
      orderId,
      token,
      confirmed: existing?.confirmed ?? false,
      confirmedAt: existing?.confirmedAt,
      createdAt: existing?.createdAt ?? Date.now(),
      details: {
        playerId: body.playerId,
        diamonds: body.diamonds,
        packagePrice: body.packagePrice,
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        cardLast4: body.cardLast4,
      },
    };
    store.set(orderId, record);

    const baseUrl = resolveBaseUrl(req);
    const confirmUrl = `${baseUrl}/confirm-payment?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`;
    const zeroLabel = body.zeroAmount?.trim() || (body.currencySymbol ? `0.00 ${body.currencySymbol}` : '0.00 $');

    const message = [
      `🔐 <b>طلب تأكيد طريقة الدفع (${escapeHtml(zeroLabel)})</b>`,
      '',
      `🆔 رقم الطلب: <code>${escapeHtml(orderId)}</code>`,
      body.playerId ? `🎮 Player ID: <code>${escapeHtml(body.playerId)}</code>` : '',
      body.diamonds ? `💎 الباقة: <b>${Number(body.diamonds).toLocaleString('en-US')} Diamonds</b>` : '',
      body.packagePrice ? `💰 السعر: <b>${escapeHtml(body.packagePrice)}</b>` : '',
      body.fullName ? `👤 العميل: ${escapeHtml(body.fullName)}` : '',
      body.cardLast4 ? `💳 البطاقة: <code>•••• ${escapeHtml(body.cardLast4)}</code>` : '',
      '',
      '👇 <b>اضغط على الرابط أدناه لتأكيد الدفع وتحويل العميل تلقائياً لصفحة تأكيد الطلب:</b>',
      confirmUrl,
    ]
      .filter(Boolean)
      .join('\n');

    const siteSettings = await readSettings();
    const accounts = siteSettings.telegramAccounts.filter((a) => a.botToken && a.chatId);

    if (accounts.length === 0) {
      const envToken = process.env.TELEGRAM_BOT_TOKEN;
      const envChat = process.env.TELEGRAM_CHAT_ID;
      if (envToken && envChat) {
        accounts.push({ botToken: envToken, chatId: envChat, label: 'env' });
      }
    }

    if (accounts.length === 0) {
      console.log('=== PAYMENT CONFIRMATION LINK (Telegram not configured) ===');
      console.log(`Order: ${orderId} | Link: ${confirmUrl}`);
      return NextResponse.json({ success: true, demo: true, sent: 0, total: 0 });
    }

    const results = await Promise.all(
      accounts.map(async (a) => {
        try {
          const res = await fetch(`https://api.telegram.org/bot${a.botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: a.chatId,
              text: message,
              parse_mode: 'HTML',
              disable_web_page_preview: true,
            }),
          });
          return res.ok;
        } catch {
          return false;
        }
      })
    );

    const sent = results.filter(Boolean).length;
    return NextResponse.json({ success: sent > 0, sent, total: accounts.length });
  } catch (err) {
    console.error('payment-confirm POST error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

/* ─── GET: customer polls confirmation status ─── */
export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get('orderId')?.trim();
  if (!orderId) {
    return NextResponse.json({ confirmed: false, error: 'Missing orderId' }, { status: 400 });
  }

  const record = getConfirmStore().get(orderId);
  if (record?.confirmed) {
    return NextResponse.json({ confirmed: true, orderId });
  }

  if (isDatabaseConfigured()) {
    try {
      const rows = await db
        .select({ status: orders.status })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      if (rows[0]?.status === 'completed') {
        return NextResponse.json({ confirmed: true, orderId });
      }
    } catch {
      /* ignore */
    }
  } else {
    const mockOrder = getMockStore().orders.get(orderId);
    if (mockOrder?.status === 'completed') {
      return NextResponse.json({ confirmed: true, orderId });
    }
  }

  return NextResponse.json({ confirmed: false, orderId });
}

/* ─── PUT: support team confirms payment via Telegram link ─── */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json() as { orderId?: string; token?: string };
    const orderId = body.orderId?.trim();
    const token = body.token?.trim();

    if (!orderId || !token) {
      return NextResponse.json({ success: false, error: 'missing_params' }, { status: 400 });
    }

    const expectedToken = signOrderToken(orderId);
    if (!safeTokenEquals(token, expectedToken)) {
      return NextResponse.json({ success: false, error: 'invalid_token' }, { status: 403 });
    }

    const store = getConfirmStore();
    const existing = store.get(orderId);
    const updated: ConfirmRecord = {
      orderId,
      token: expectedToken,
      confirmed: true,
      confirmedAt: Date.now(),
      createdAt: existing?.createdAt ?? Date.now(),
      details: existing?.details,
    };
    store.set(orderId, updated);

    // Mark order as completed in store / DB
    if (!isDatabaseConfigured()) {
      const mockOrders = getMockStore().orders;
      const existingOrder = mockOrders.get(orderId);
      if (existingOrder) {
        mockOrders.set(orderId, {
          ...existingOrder,
          status: 'completed',
          updatedAt: new Date(),
        });
      }
    } else {
      try {
        await db
          .update(orders)
          .set({ status: 'completed', updatedAt: new Date() })
          .where(eq(orders.id, orderId));
      } catch (err) {
        console.error('payment-confirm DB update error:', err);
      }
    }

    return NextResponse.json({
      success: true,
      confirmed: true,
      orderId,
      details: updated.details ?? null,
    });
  } catch (err) {
    console.error('payment-confirm PUT error:', err);
    return NextResponse.json({ success: false, error: 'internal_error' }, { status: 500 });
  }
}
