'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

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

function OrderDetailsCard({ orderId, details }: { orderId: string; details: ConfirmDetails | null }) {
  const isCrypto = details?.paymentMethod === 'crypto' || Boolean(details?.cryptoCoin);
  return (
    <div className="bg-[#1A1A1F] border border-[#1F1F24] rounded-2xl p-4 text-sm space-y-2.5 text-start">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[#A8A298] shrink-0">رقم الطلب</span>
        <span className="text-[#E8E4DE] font-mono font-semibold" dir="ltr">{orderId}</span>
      </div>
      {details?.playerId && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">Player ID</span>
          <span className="text-[#E8E4DE] font-mono" dir="ltr">{details.playerId}</span>
        </div>
      )}
      {details?.diamonds ? (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">الباقة</span>
          <span className="text-[#F5A623] font-semibold">💎 {details.diamonds.toLocaleString('en-US')}</span>
        </div>
      ) : null}
      {details?.packagePrice && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">المبلغ</span>
          <span className="text-[#E8E4DE] font-semibold" dir="ltr">{details.packagePrice}</span>
        </div>
      )}
      {isCrypto && details?.cryptoAmount && details?.cryptoCoin && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">المبلغ بالكريبتو</span>
          <span className="text-[#F5A623] font-mono font-bold" dir="ltr">
            {details.cryptoAmount} {details.cryptoCoin}
            {details.cryptoNetwork ? ` (${details.cryptoNetwork})` : ''}
          </span>
        </div>
      )}
      {isCrypto && details?.cryptoWallet && (
        <div className="pt-2 border-t border-[#1F1F24] space-y-1">
          <span className="text-[#A8A298] block text-xs">المحفظة المستلمة</span>
          <div className="text-[#E8E4DE] font-mono text-[11px] bg-[#0A0A0B] border border-[#1F1F24] rounded-lg px-2.5 py-1.5 break-all" dir="ltr">
            {details.cryptoWallet}
          </div>
        </div>
      )}
      {isCrypto && details?.txHash && (
        <div className="pt-2 border-t border-[#1F1F24] space-y-1">
          <span className="text-[#A8A298] block text-xs">TXID / هاش المعاملة</span>
          <div className="text-emerald-400 font-mono text-[11px] bg-[#0A0A0B] border border-[#1F1F24] rounded-lg px-2.5 py-1.5 break-all" dir="ltr">
            {details.txHash}
          </div>
        </div>
      )}
      {!isCrypto && details?.cardLast4 && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">البطاقة</span>
          <span className="text-[#E8E4DE] font-mono" dir="ltr">•••• {details.cardLast4}</span>
        </div>
      )}
      {details?.fullName && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">العميل</span>
          <span className="text-[#E8E4DE] truncate">{details.fullName}</span>
        </div>
      )}
      {details?.phone && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">الهاتف</span>
          <span className="text-[#E8E4DE] font-mono" dir="ltr">{details.phone}</span>
        </div>
      )}
      {details?.email && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298] shrink-0">البريد</span>
          <span className="text-[#E8E4DE] text-xs truncate max-w-[200px]" dir="ltr">{details.email}</span>
        </div>
      )}
    </div>
  );
}

function ConfirmPaymentContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const token = searchParams.get('token') || '';
  const mode = searchParams.get('mode') || '';
  const preset = searchParams.get('preset') || '';
  const isReviewMode = mode === 'review';

  const [status, setStatus] = useState<'loading' | 'review' | 'success' | 'rejected' | 'error'>('loading');
  const [details, setDetails] = useState<ConfirmDetails | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState<'confirm' | 'reject' | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (!orderId || !token) {
      setStatus('error');
      setErrorMsg('رابط التأكيد غير مكتمل أو غير صالح.');
      return;
    }

    (async () => {
      try {
        if (isReviewMode) {
          const res = await fetch(
            `/api/payment-confirm?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}&includeDetails=1`,
            { cache: 'no-store' },
          );
          const data = await res.json() as {
            confirmed?: boolean;
            rejected?: boolean;
            status?: string;
            error?: string;
            details?: ConfirmDetails | null;
          };

          if (!res.ok) {
            setStatus('error');
            setErrorMsg(
              data.error === 'invalid_token'
                ? 'رابط المراجعة غير صالح أو منتهي الصلاحية.'
                : 'تعذر تحميل تفاصيل الطلب، يرجى المحاولة مرة أخرى.',
            );
            return;
          }

          setDetails(data.details ?? null);
          if (data.confirmed || data.status === 'confirmed') {
            setStatus('success');
          } else if (data.rejected || data.status === 'rejected') {
            setStatus('rejected');
          } else {
            setStatus('review');
          }
          return;
        }

        const res = await fetch('/api/payment-confirm', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, token, action: 'confirm' }),
        });
        const data = await res.json() as {
          success?: boolean;
          error?: string;
          details?: ConfirmDetails | null;
        };

        if (res.ok && data.success) {
          setDetails(data.details ?? null);
          setStatus('success');
        } else {
          setStatus('error');
          setErrorMsg(
            data.error === 'invalid_token'
              ? 'رابط التأكيد غير صالح أو منتهي الصلاحية.'
              : 'تعذر تأكيد الطلب، يرجى المحاولة مرة أخرى.',
          );
        }
      } catch {
        setStatus('error');
        setErrorMsg('حدث خطأ في الاتصال بالخادم.');
      }
    })();
  }, [orderId, token, isReviewMode]);

  const handleDecision = async (action: 'confirm' | 'reject') => {
    setActionLoading(action);
    setErrorMsg('');
    try {
      const res = await fetch('/api/payment-confirm', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, token, action }),
      });
      const data = await res.json() as {
        success?: boolean;
        error?: string;
        details?: ConfirmDetails | null;
      };

      if (res.ok && data.success) {
        if (data.details) setDetails(data.details);
        setStatus(action === 'confirm' ? 'success' : 'rejected');
      } else {
        setErrorMsg(
          data.error === 'invalid_token'
            ? 'رابط المراجعة غير صالح أو منتهي الصلاحية.'
            : 'تعذر تنفيذ الإجراء، يرجى المحاولة مرة أخرى.',
        );
      }
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setActionLoading(null);
    }
  };

  const isCrypto = details?.paymentMethod === 'crypto' || Boolean(details?.cryptoCoin);

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A0A0B] flex items-center justify-center px-4 py-8">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_30%,rgba(245,166,35,0.08)_0%,transparent_60%)] pointer-events-none" />
      <div className="relative w-full max-w-md bg-[#111114] border border-[#1F1F24] rounded-3xl p-7 text-center shadow-2xl">
        {status === 'loading' && (
          <div className="py-10 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full border-4 border-[#1F1F24] border-t-[#F5A623] animate-spin" />
            <h1 className="text-xl font-bold text-[#E8E4DE]">
              {isReviewMode ? 'جارٍ تحميل تفاصيل الطلب...' : 'جارٍ تأكيد طريقة الدفع...'}
            </h1>
            <p className="text-sm text-[#A8A298]">يرجى الانتظار لحظة</p>
          </div>
        )}

        {status === 'review' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5A623]/12 border border-[#F5A623]/30 text-[#F5A623] text-xs font-bold">
                <span>{isCrypto ? '₿' : '🧾'}</span>
                <span>{isCrypto ? 'مراجعة دفع بالعملات الرقمية' : 'مراجعة طلب الدفع'}</span>
              </div>
              <h1 className="text-2xl font-bold text-[#E8E4DE]">مراجعة وتأكيد العملية</h1>
              <p className="text-xs text-[#A8A298] leading-relaxed">
                تحقق من تفاصيل الطلب والتحويل أدناه، ثم اختر تأكيد الدفع أو رفض العملية.
              </p>
            </div>

            {preset === 'confirm' && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300 font-medium">
                اخترت تأكيد الدفع — اضغط زر «تأكيد الدفع» بالأسفل لإتمام العملية.
              </div>
            )}
            {preset === 'reject' && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300 font-medium">
                اخترت رفض العملية — اضغط زر «رفض العملية» بالأسفل لتحديث حالة الطلب.
              </div>
            )}

            <OrderDetailsCard orderId={orderId} details={details} />

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => handleDecision('confirm')}
                className={`py-3.5 px-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                  preset === 'confirm'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0A0A0B] shadow-[0_0_24px_rgba(16,185,129,0.35)] ring-2 ring-emerald-300'
                    : 'btn-gold gold-glow'
                }`}
              >
                {actionLoading === 'confirm' ? 'جارٍ التأكيد...' : '✅ تأكيد الدفع'}
              </button>
              <button
                type="button"
                disabled={actionLoading !== null}
                onClick={() => handleDecision('reject')}
                className={`py-3.5 px-3 rounded-xl font-bold text-sm border transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                  preset === 'reject'
                    ? 'bg-red-500 hover:bg-red-400 text-white border-red-400 shadow-[0_0_24px_rgba(239,68,68,0.35)] ring-2 ring-red-300'
                    : 'bg-red-500/12 border-red-500/40 text-red-400 hover:bg-red-500/20'
                }`}
              >
                {actionLoading === 'reject' ? 'جارٍ الرفض...' : '❌ رفض العملية'}
              </button>
            </div>

            <Link
              href="/dashboard"
              className="inline-block w-full py-2.5 rounded-xl font-medium text-xs bg-[#1A1A1F] border border-[#1F1F24] text-[#A8A298] hover:text-[#E8E4DE] transition-colors"
            >
              فتح لوحة التحكم
            </Link>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5">
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-[#F5A623] to-[#FF6B2B] flex items-center justify-center gold-glow">
              <svg className="w-10 h-10 text-[#0A0A0B]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <div>
              <h1 className="text-2xl font-bold text-[#E8E4DE] mb-2">تم تأكيد الدفع بنجاح ✅</h1>
              <p className="text-sm text-[#A8A298] leading-relaxed">
                تم تأكيد عملية الدفع الخاصة بالطلب، وسيتم تحويل العميل تلقائياً إلى صفحة تأكيد الطلب الآن.
              </p>
            </div>

            <OrderDetailsCard orderId={orderId} details={details} />

            <Link href="/dashboard" className="btn-gold inline-block w-full py-3.5 rounded-xl font-bold text-sm">
              فتح لوحة التحكم
            </Link>
          </div>
        )}

        {status === 'rejected' && (
          <div className="space-y-5">
            <div className="w-20 h-20 mx-auto rounded-full bg-red-500/15 border-2 border-red-500/40 flex items-center justify-center">
              <svg className="w-10 h-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>

            <div>
              <h1 className="text-2xl font-bold text-red-400 mb-2">تم رفض العملية ❌</h1>
              <p className="text-sm text-[#A8A298] leading-relaxed">
                تم تسجيل رفض الطلب بنجاح، وسيظهر إشعار الرفض للعميل تلقائياً مع إمكانية إعادة المحاولة.
              </p>
            </div>

            <OrderDetailsCard orderId={orderId} details={details} />

            <Link href="/dashboard" className="inline-block w-full py-3.5 rounded-xl font-bold text-sm bg-[#1A1A1F] border border-[#1F1F24] text-[#E8E4DE] hover:border-[#F5A623]/40 transition-colors">
              فتح لوحة التحكم
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-5 py-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-3xl">
              ❌
            </div>
            <div>
              <h1 className="text-xl font-bold text-red-400 mb-2">تعذر التأكيد</h1>
              <p className="text-sm text-[#A8A298]">{errorMsg}</p>
            </div>
            <Link href="/" className="inline-block w-full py-3 rounded-xl font-semibold text-sm bg-[#1A1A1F] border border-[#1F1F24] text-[#E8E4DE] hover:border-[#F5A623]/40 transition-colors">
              العودة للرئيسية
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ConfirmPaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
          <div className="text-[#F5A623] text-4xl diamond-float">💎</div>
        </div>
      }
    >
      <ConfirmPaymentContent />
    </Suspense>
  );
}
