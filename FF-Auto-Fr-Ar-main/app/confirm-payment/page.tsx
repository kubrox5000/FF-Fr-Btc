'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface ConfirmDetails {
  playerId?: string;
  diamonds?: number;
  packagePrice?: string;
  fullName?: string;
  cardLast4?: string;
}

function ConfirmPaymentContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [details, setDetails] = useState<ConfirmDetails | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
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
        const res = await fetch('/api/payment-confirm', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, token }),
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
              : 'تعذر تأكيد الطلب، يرجى المحاولة مرة أخرى.'
          );
        }
      } catch {
        setStatus('error');
        setErrorMsg('حدث خطأ في الاتصال بالخادم.');
      }
    })();
  }, [orderId, token]);

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A0A0B] flex items-center justify-center px-4">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_30%,rgba(245,166,35,0.08)_0%,transparent_60%)] pointer-events-none" />
      <div className="relative w-full max-w-md bg-[#111114] border border-[#1F1F24] rounded-3xl p-8 text-center shadow-2xl">
        {status === 'loading' && (
          <div className="py-10 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full border-4 border-[#1F1F24] border-t-[#F5A623] animate-spin" />
            <h1 className="text-xl font-bold text-[#E8E4DE]">جارٍ تأكيد طريقة الدفع...</h1>
            <p className="text-sm text-[#A8A298]">يرجى الانتظار لحظة</p>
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
                تم تأكيد طريقة الدفع الخاصة بالطلب، وسيتم تحويل العميل تلقائياً إلى صفحة تأكيد الطلب الآن.
              </p>
            </div>

            <div className="bg-[#1A1A1F] border border-[#1F1F24] rounded-2xl p-4 text-sm space-y-2.5 text-start">
              <div className="flex items-center justify-between">
                <span className="text-[#A8A298]">رقم الطلب</span>
                <span className="text-[#E8E4DE] font-mono font-semibold" dir="ltr">{orderId}</span>
              </div>
              {details?.playerId && (
                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F24]">
                  <span className="text-[#A8A298]">Player ID</span>
                  <span className="text-[#E8E4DE] font-mono" dir="ltr">{details.playerId}</span>
                </div>
              )}
              {details?.diamonds && (
                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F24]">
                  <span className="text-[#A8A298]">الباقة</span>
                  <span className="text-[#F5A623] font-semibold">💎 {details.diamonds.toLocaleString('en-US')}</span>
                </div>
              )}
              {details?.packagePrice && (
                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F24]">
                  <span className="text-[#A8A298]">المبلغ</span>
                  <span className="text-[#E8E4DE] font-semibold" dir="ltr">{details.packagePrice}</span>
                </div>
              )}
              {details?.cardLast4 && (
                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F24]">
                  <span className="text-[#A8A298]">البطاقة</span>
                  <span className="text-[#E8E4DE] font-mono" dir="ltr">•••• {details.cardLast4}</span>
                </div>
              )}
            </div>

            <Link href="/dashboard" className="btn-gold inline-block w-full py-3.5 rounded-xl font-bold text-sm">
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
