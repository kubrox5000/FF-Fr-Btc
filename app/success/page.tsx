'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useGeo } from '@/components/GeoProvider';
import { trackPurchase } from '@/lib/facebook-pixel';
import { DIAMOND_PACKAGES, type DiamondPackage } from '@/lib/packages';
import { getClientSettings } from '@/lib/settings-client';

const PaymentModal = dynamic(() => import('@/components/PaymentModal'), { ssr: false });

function SuccessContent() {
  const { t, dir } = useGeo();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId  = searchParams.get('orderId') || 'N/A';
  const diamonds = searchParams.get('diamonds') || '0';
  const playerId = searchParams.get('playerId') || '';
  const amount   = parseFloat(searchParams.get('amount') || '0');
  const isDemo   = searchParams.get('demo') === 'true';

  const [activeModalMethod, setActiveModalMethod] = useState<'card' | 'crypto' | null>(null);
  const [cardEnabled, setCardEnabled] = useState(true);
  const [cryptoEnabled, setCryptoEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    getClientSettings().then((s) => {
      if (!active || !s) return;
      if (typeof s.cardEnabled === 'boolean') setCardEnabled(s.cardEnabled);
      if (typeof s.cryptoEnabled === 'boolean') setCryptoEnabled(s.cryptoEnabled);
    });
    return () => { active = false; };
  }, []);

  const selectedPackage = useMemo<DiamondPackage>(() => {
    const numDiamonds = Number(diamonds) || 0;
    const exact = DIAMOND_PACKAGES.find(p => p.diamonds === numDiamonds);
    if (exact) return exact;
    if (numDiamonds > 0 && amount > 0) {
      return {
        id: `pkg_${numDiamonds}`,
        diamonds: numDiamonds,
        bonus: 0,
        priceUSD: amount,
      };
    }
    return DIAMOND_PACKAGES[0];
  }, [diamonds, amount]);

  // Purchase pixel event — deduplicated by orderId + useRef guard
  const firedRef = useRef(false);
  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    trackPurchase({
      value: amount || 0,
      currency: 'USD',
      content_ids: [orderId],
      content_name: `Free Fire ${diamonds} Diamonds`,
      orderId,
    });
  }, [amount, orderId, diamonds]);

  const handleOpenMethod = (method: 'card' | 'crypto') => {
    if (!playerId) {
      router.push('/#packages');
      return;
    }
    setActiveModalMethod(method);
  };

  const handleModalSuccess = () => {
    setActiveModalMethod(null);
    const nextOrderId = `FF-${Date.now()}`;
    router.push(
      `/success?orderId=${nextOrderId}&diamonds=${selectedPackage.diamonds}&playerId=${encodeURIComponent(playerId)}&amount=${selectedPackage.priceUSD}`
    );
  };

  return (
    <div style={{ direction: dir }} className="min-h-screen bg-[#0A0A0B] flex items-center justify-center px-3.5 sm:px-4 py-8 sm:py-10">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_30%,rgba(245,166,35,0.08)_0%,transparent_60%)]" />
      <div className="relative w-full max-w-lg">
        <div className="bg-[#111114] border border-amber-500/30 rounded-3xl p-5 sm:p-8 text-center shadow-2xl">
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-5 rounded-full bg-gradient-to-br from-amber-500/20 to-red-500/20 border border-amber-500/40 flex items-center justify-center">
            <svg className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>

          <h1 className="text-[19px] sm:text-2xl font-bold text-[#E8E4DE] leading-snug text-balance mb-2.5">
            {t.success.title}
          </h1>
          <p className="text-[#A8A298] text-[13px] sm:text-sm leading-relaxed text-balance max-w-md mx-auto mb-5">
            {t.success.subtitle}
          </p>

          {/* Order summary — clean non-truncating rows on every screen size */}
          <div className="bg-[#1A1A1F] border border-[#1F1F24] rounded-2xl p-3.5 sm:p-4 mb-5 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg sm:text-xl shrink-0">💎</span>
                <span className="text-[#E8E4DE] font-bold whitespace-nowrap">
                  {Number(diamonds).toLocaleString()} {t.packages.diamonds}
                </span>
              </div>
              {selectedPackage.priceUSD > 0 && (
                <span className="text-[#F5A623] font-bold text-xs sm:text-sm tabular-nums whitespace-nowrap">
                  ${selectedPackage.priceUSD.toFixed(2)} USD
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2.5 border-t border-[#1F1F24] text-xs sm:text-sm">
              <span className="text-[#A8A298]">{t.success.orderId}</span>
              <span className="text-[#E8E4DE] font-mono text-xs break-all" dir="ltr">{orderId}</span>
            </div>
            {playerId && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2.5 border-t border-[#1F1F24] text-xs sm:text-sm">
                <span className="text-[#A8A298]">{t.order.playerId}</span>
                <span className="text-[#E8E4DE] font-mono text-xs sm:text-sm" dir="ltr">{playerId}</span>
              </div>
            )}
          </div>

          <p className="text-[#E8E4DE]/90 text-[13px] sm:text-sm text-start leading-relaxed text-pretty mb-3.5">
            {t.success.message}
          </p>

          {/* Option 1: Try another card */}
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/5 p-3.5 sm:p-4 mb-3 text-start">
            <p className="text-blue-400 font-bold text-[13px] sm:text-sm leading-snug text-balance mb-1">
              {t.success.option1Title}
            </p>
            <p className="text-blue-200/75 text-xs leading-relaxed text-pretty">
              {t.success.option1Desc}
            </p>
          </div>

          {/* Option 2: Pay with cryptocurrency */}
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5 sm:p-4 mb-3 text-start">
            <p className="text-amber-400 font-bold text-[13px] sm:text-sm leading-snug text-balance mb-1">
              {t.success.option2Title}
            </p>
            <p className="text-amber-200/75 text-xs leading-relaxed text-pretty">
              {t.success.option2Desc}
            </p>
          </div>

          {/* Security notice */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 sm:p-4 mb-5 text-start">
            <p className="text-emerald-400 font-bold text-[13px] sm:text-sm leading-snug mb-1">
              {t.success.securityTitle}
            </p>
            <p className="text-emerald-300/80 text-xs leading-relaxed text-pretty">
              {t.success.securityDesc}
            </p>
          </div>

          {/* Closing note & signature */}
          <div className="mb-5 text-center space-y-1 px-1">
            <p className="text-[#A8A298] text-xs sm:text-sm leading-relaxed text-balance">{t.success.thanksLine}</p>
            <p className="text-[#E8E4DE] font-bold text-sm">{t.success.teamSignature}</p>
          </div>

          {isDemo && (
            <div className="bg-[#F5A623]/10 border border-[#F5A623]/30 rounded-xl px-4 py-3 mb-4 text-xs text-[#F5A623] text-start">
              🔧 Demo Mode — Add <code className="font-mono">STRIPE_SECRET_KEY</code> to enable real payments.
            </div>
          )}

          {/* Action buttons: Card & Crypto */}
          {(cardEnabled || cryptoEnabled) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              {cardEnabled && (
                <button
                  type="button"
                  onClick={() => handleOpenMethod('card')}
                  className="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 border border-blue-400/30 shadow-lg shadow-blue-500/15 transition-all cursor-pointer"
                >
                  {t.success.payByCard}
                </button>
              )}
              {cryptoEnabled && (
                <button
                  type="button"
                  onClick={() => handleOpenMethod('crypto')}
                  className="btn-gold w-full py-3.5 px-4 rounded-xl font-bold text-sm transition-all cursor-pointer"
                >
                  {t.success.payByCrypto}
                </button>
              )}
            </div>
          )}

          <Link href="/" className="inline-block w-full py-3 rounded-xl font-semibold text-sm text-[#A8A298] hover:text-[#E8E4DE] bg-[#1A1A1F] border border-[#1F1F24] hover:border-[#2C2C34] transition-all">
            {t.success.backHome}
          </Link>
        </div>
      </div>

      {activeModalMethod && (
        <PaymentModal
          selectedPackage={selectedPackage}
          playerId={playerId}
          initialPaymentMethod={activeModalMethod}
          lockPaymentMethod
          onClose={() => setActiveModalMethod(null)}
          onSuccess={handleModalSuccess}
        />
      )}
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center"><div className="text-[#F5A623] text-4xl diamond-float">💎</div></div>}>
      <SuccessContent />
    </Suspense>
  );
}
