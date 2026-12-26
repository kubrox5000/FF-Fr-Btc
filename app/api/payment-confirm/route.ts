import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { readSettings } from '@/app/api/settings/route';
import { db } from '@/db';
import { getMockStore, isDatabaseConfigured } from '@/db/connection';
import { orders } from '@/db/schemas/orders';
import { eq } from 'drizzle-orm';

interface ConfirmDetails {
  playerId?: string;
  diamonds?: number;
  packagePrice?: string;
  fullName?: string;
  phone?: string;
  email?: string;
  cardLast4?: string;
  paymentMethod?: 'card' | 'crypto';
  cryptoCoin?: string;
  cryptoNetwork?: string;
  cryptoAmount?: string;
  cryptoWallet?: string;
  txHash?: string;
}

interface ConfirmRecord {
  orderId: string;
  token: string;
  confirmed: boolean;
  confirmedAt?: number;
  rejected?: boolean;
  rejectedAt?: number;
  createdAt: number;
  details?: ConfirmDetails;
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

function escapeHtmlAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, '&quot;');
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

interface StoredOrderSummary {
  status?: string;
  playerId?: string;
  diamonds?: number;
  priceUsd?: number;
  currency?: string | null;
  amountPaid?: number | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  cardLast4?: string | null;
  cardType?: string | null;
  notes?: string | null;
}

async function resolveOrderFromStore(orderId: string): Promise<StoredOrderSummary | null> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await db
        .select({
          status: orders.status,
          playerId: orders.playerId,
          diamonds: orders.diamonds,
          priceUsd: orders.priceUsd,
          currency: orders.currency,
          amountPaid: orders.amountPaid,
          fullName: orders.fullName,
          email: orders.email,
          phone: orders.phone,
          cardLast4: orders.cardLast4,
          cardType: orders.cardType,
          notes: orders.notes,
        })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      return rows[0] ?? null;
    } catch {
      return null;
    }
  }
  const mockOrder = getMockStore().orders.get(orderId);
  return mockOrder ?? null;
}

function buildDetailsFromOrder(order: StoredOrderSummary): ConfirmDetails {
  const details: ConfirmDetails = {
    playerId: order.playerId,
    diamonds: order.diamonds,
    fullName: order.fullName ?? undefined,
    email: order.email ?? undefined,
    phone: order.phone ?? undefined,
    cardLast4: order.cardLast4 ?? undefined,
  };

  if (typeof order.priceUsd === 'number') {
    details.packagePrice = `$${order.priceUsd.toFixed(2)}`;
  }

  if (order.cardType?.startsWith('CRYPTO:')) {
    details.paymentMethod = 'crypto';
    const pair = order.cardType.slice('CRYPTO:'.length);
    const [coin, network] = pair.split('-');
    if (coin) details.cryptoCoin = coin;
    if (network) details.cryptoNetwork = network;
  } else {
    details.paymentMethod = 'card';
  }

  if (order.notes) {
    const amountMatch = order.notes.match(/Crypto:\s*([^\s]+)\s+([^\s]+)\s+\(([^)]+)\)/);
    if (amountMatch) {
      details.cryptoAmount = amountMatch[1];
      details.cryptoCoin = amountMatch[2];
      details.cryptoNetwork = amountMatch[3];
      details.paymentMethod = 'crypto';
    }
    const txMatch = order.notes.match(/TXID:\s*([^\s|]+)/);
    if (txMatch) {
      details.txHash = txMatch[1];
    }
  }

  return details;
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  inlineKeyboard?: Array<Array<{ text: string; url: string }>>,
): Promise<boolean> {
  const endpoint = `https://api.telegram.org/bot${botToken}/sendMessage`;
  const basePayload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        inlineKeyboard ? { ...basePayload, reply_markup: { inline_keyboard: inlineKeyboard } } : basePayload,
      ),
    });
    if (res.ok) return true;

    // Fallback without reply_markup if Telegram rejected button URL formatting
    if (inlineKeyboard) {
      const retry = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(basePayload),
      });
      return retry.ok;
    }
    return false;
  } catch {
    return false;
  }
}

/* ─── POST: create confirmation / review link & send to Telegram support ─── */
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
      paymentMethod?: 'card' | 'crypto';
      cryptoCoin?: string;
      cryptoNetwork?: string;
      cryptoAmount?: string;
      cryptoWallet?: string;
      txHash?: string;
      reviewMode?: boolean;
    };

    const orderId = body.orderId?.trim();
    if (!orderId) {
      return NextResponse.json({ error: 'Missing orderId' }, { status: 400 });
    }

    const token = signOrderToken(orderId);
    const store = getConfirmStore();
    const existing = store.get(orderId);
    const isCrypto = body.paymentMethod === 'crypto';
    const useReviewMode = isCrypto || Boolean(body.reviewMode);

    const record: ConfirmRecord = {
      orderId,
      token,
      confirmed: existing?.confirmed ?? false,
      confirmedAt: existing?.confirmedAt,
      rejected: existing?.rejected ?? false,
      rejectedAt: existing?.rejectedAt,
      createdAt: existing?.createdAt ?? Date.now(),
      details: {
        playerId: body.playerId,
        diamonds: body.diamonds,
        packagePrice: body.packagePrice,
        fullName: body.fullName,
        phone: body.phone,
        email: body.email,
        cardLast4: body.cardLast4,
        paymentMethod: isCrypto ? 'crypto' : 'card',
        cryptoCoin: body.cryptoCoin,
        cryptoNetwork: body.cryptoNetwork,
        cryptoAmount: body.cryptoAmount,
        cryptoWallet: body.cryptoWallet,
        txHash: body.txHash,
      },
    };
    store.set(orderId, record);

    const baseUrl = resolveBaseUrl(req);
    const baseConfirmUrl = `${baseUrl}/confirm-payment?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`;
    const reviewUrl = `${baseConfirmUrl}&mode=review`;
    const targetUrl = useReviewMode ? reviewUrl : baseConfirmUrl;
    const zeroLabel = body.zeroAmount?.trim() || (body.currencySymbol ? `0.00 ${body.currencySymbol}` : '0.00 $');

    const message = [
      isCrypto
        ? `₿ <b>طلب مراجعة وتأكيد دفع عملات رقمية (${escapeHtml(body.cryptoCoin || 'CRYPTO')})</b>`
        : useReviewMode
          ? `🧾 <b>طلب مراجعة وتأكيد عملية دفع</b>`
          : `🔐 <b>طلب تأكيد طريقة الدفع (${escapeHtml(zeroLabel)})</b>`,
      '',
      `🆔 رقم الطلب: <code>${escapeHtml(orderId)}</code>`,
      body.playerId ? `🎮 Player ID: <code>${escapeHtml(body.playerId)}</code>` : '',
      body.diamonds ? `💎 الباقة: <b>${Number(body.diamonds).toLocaleString('en-US')} Diamonds</b>` : '',
      body.packagePrice ? `💰 السعر: <b>${escapeHtml(body.packagePrice)}</b>` : '',
      isCrypto && body.cryptoAmount && body.cryptoCoin
        ? `🪙 المبلغ بالكريبتو: <b>${escapeHtml(body.cryptoAmount)} ${escapeHtml(body.cryptoCoin)}</b>${body.cryptoNetwork ? ` (${escapeHtml(body.cryptoNetwork)})` : ''}`
        : '',
      isCrypto && body.cryptoWallet
        ? `👛 المحفظة: <code>${escapeHtml(body.cryptoWallet)}</code>`
        : '',
      isCrypto && body.txHash
        ? `🔗 TXID: <code>${escapeHtml(body.txHash)}</code>`
        : '',
      !isCrypto && body.cardLast4 ? `💳 البطاقة: <code>•••• ${escapeHtml(body.cardLast4)}</code>` : '',
      body.fullName ? `👤 العميل: ${escapeHtml(body.fullName)}` : '',
      body.phone ? `📱 الهاتف: <code>${escapeHtml(body.phone)}</code>` : '',
      body.email ? `📧 البريد: ${escapeHtml(body.email)}` : '',
      '',
      useReviewMode
        ? `👇 <b>راجع التحويل واضغط على الرابط أدناه لتأكيد أو رفض العملية:</b>`
        : '👇 <b>اضغط على الرابط أدناه لتأكيد الدفع وتحويل العميل تلقائياً لصفحة تأكيد الطلب:</b>',
      useReviewMode
        ? `<a href="${escapeHtmlAttr(reviewUrl)}">🔍 مراجعة الطلب (تأكيد / رفض)</a>`
        : escapeHtml(baseConfirmUrl),
      useReviewMode ? escapeHtml(reviewUrl) : '',
    ]
      .filter(Boolean)
      .join('\n');

    const inlineKeyboard =
      useReviewMode && reviewUrl.startsWith('https://')
        ? [
            [
              { text: '✅ تأكيد الدفع', url: `${reviewUrl}&preset=confirm` },
              { text: '❌ رفض العملية', url: `${reviewUrl}&preset=reject` },
            ],
          ]
        : undefined;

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
      console.log('=== PAYMENT CONFIRMATION / REVIEW LINK (Telegram not configured) ===');
      console.log(`Order: ${orderId} | Mode: ${useReviewMode ? 'review' : 'confirm'} | Link: ${targetUrl}`);
      return NextResponse.json({
        success: true,
        demo: true,
        sent: 0,
        total: 0,
        reviewMode: useReviewMode,
      });
    }

    const results = await Promise.all(
      accounts.map((a) => sendTelegramMessage(a.botToken, a.chatId, message, inlineKeyboard)),
    );

    const sent = results.filter(Boolean).length;
    return NextResponse.json({
      success: sent > 0,
      sent,
      total: accounts.length,
      reviewMode: useReviewMode,
    });
  } catch (err) {
    console.error('payment-confirm POST error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

/* ─── GET: customer polls confirmation status & review page fetches details ─── */
export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get('orderId')?.trim();
  const token = req.nextUrl.searchParams.get('token')?.trim();
  const includeDetails = req.nextUrl.searchParams.get('includeDetails') === '1';

  if (!orderId) {
    return NextResponse.json({ confirmed: false, rejected: false, status: 'pending', error: 'Missing orderId' }, { status: 400 });
  }

  let authorizedForDetails = false;
  if (includeDetails) {
    if (!token || !safeTokenEquals(token, signOrderToken(orderId))) {
      return NextResponse.json(
        { confirmed: false, rejected: false, status: 'pending', error: 'invalid_token' },
        { status: 403 },
      );
    }
    authorizedForDetails = true;
  }

  const record = getConfirmStore().get(orderId);
  let confirmed = Boolean(record?.confirmed);
  let rejected = Boolean(record?.rejected);
  let storedOrder: StoredOrderSummary | null = null;

  if ((!confirmed && !rejected) || (authorizedForDetails && !record?.details)) {
    storedOrder = await resolveOrderFromStore(orderId);
    if (!confirmed && !rejected && storedOrder?.status === 'completed') {
      confirmed = true;
    } else if (!confirmed && !rejected && storedOrder?.status === 'failed') {
      rejected = true;
    }
  }

  const status: 'confirmed' | 'rejected' | 'pending' = confirmed
    ? 'confirmed'
    : rejected
      ? 'rejected'
      : 'pending';

  if (authorizedForDetails) {
    const details = record?.details ?? (storedOrder ? buildDetailsFromOrder(storedOrder) : null);
    return NextResponse.json({ confirmed, rejected, status, orderId, details });
  }

  return NextResponse.json({ confirmed, rejected, status, orderId });
}

/* ─── PUT: support team approves or rejects payment via Telegram link ─── */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json() as {
      orderId?: string;
      token?: string;
      action?: 'confirm' | 'reject';
    };
    const orderId = body.orderId?.trim();
    const token = body.token?.trim();
    const action = body.action ?? 'confirm';

    if (!orderId || !token) {
      return NextResponse.json({ success: false, error: 'missing_params' }, { status: 400 });
    }

    if (action !== 'confirm' && action !== 'reject') {
      return NextResponse.json({ success: false, error: 'invalid_action' }, { status: 400 });
    }

    const expectedToken = signOrderToken(orderId);
    if (!safeTokenEquals(token, expectedToken)) {
      return NextResponse.json({ success: false, error: 'invalid_token' }, { status: 403 });
    }

    const store = getConfirmStore();
    const existing = store.get(orderId);
    const storedOrder = !existing?.details ? await resolveOrderFromStore(orderId) : null;
    const details = existing?.details ?? (storedOrder ? buildDetailsFromOrder(storedOrder) : undefined);

    const isApprove = action === 'confirm';
    const nextOrderStatus = isApprove ? 'completed' : 'failed';
    const now = Date.now();

    const updated: ConfirmRecord = {
      orderId,
      token: expectedToken,
      confirmed: isApprove,
      confirmedAt: isApprove ? now : undefined,
      rejected: !isApprove,
      rejectedAt: !isApprove ? now : undefined,
      createdAt: existing?.createdAt ?? now,
      details,
    };
    store.set(orderId, updated);

    // Mirror status in store / DB
    if (!isDatabaseConfigured()) {
      const mockOrders = getMockStore().orders;
      const existingOrder = mockOrders.get(orderId);
      if (existingOrder) {
        mockOrders.set(orderId, {
          ...existingOrder,
          status: nextOrderStatus,
          updatedAt: new Date(),
        });
      }
    } else {
      try {
        await db
          .update(orders)
          .set({ status: nextOrderStatus, updatedAt: new Date() })
          .where(eq(orders.id, orderId));
      } catch (err) {
        console.error('payment-confirm DB update error:', err);
      }
    }

    return NextResponse.json({
      success: true,
      confirmed: isApprove,
      rejected: !isApprove,
      status: isApprove ? 'confirmed' : 'rejected',
      orderId,
      details: updated.details ?? null,
    });
  } catch (err) {
    console.error('payment-confirm PUT error:', err);
    return NextResponse.json({ success: false, error: 'internal_error' }, { status: 500 });
  }
}
