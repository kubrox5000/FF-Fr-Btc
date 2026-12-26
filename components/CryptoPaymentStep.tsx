'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CRYPTO_ASSETS,
  DEFAULT_CRYPTO_WALLETS,
  type CryptoSymbol,
  type CryptoWalletSetting,
  getCryptoAsset,
  getCryptoNetwork,
  getFallbackCryptoRates,
  formatCryptoAmount,
  buildPaymentQrValue,
  isValidTxHash,
  createCryptoOrderId,
} from '@/lib/crypto';
import { CryptoIcon } from './CryptoIcons';
import { getClientSettings } from '@/lib/settings-client';

/* ══════════════════════════════════════════
   LOCALIZED COPY (AR / EN / FR / ES / PT)
══════════════════════════════════════════ */
const COPY = {
  ar: {
    selectTitle: 'اختر العملة الرقمية',
    selectSubtitle: 'أسعار الصرف محدّثة لحظياً · بدون عمولات خفية',
    liveRate: 'أسعار مباشرة',
    refRate: 'أسعار مرجعية',
    popular: 'الأكثر شيوعاً',
    recommended: 'موصى به',
    networkTitle: 'اختر الشبكة',
    estFee: 'الرسوم التقريبية',
    estSpeed: 'السرعة',
    youPay: 'المبلغ المطلوب',
    rateLock: 'تثبيت السعر لمدة',
    continueBtn: 'متابعة إنشاء الفاتورة ←',
    backBtn: '→ رجوع',
    scanQr: 'امسح رمز QR من محفظتك',
    exactAmount: 'المبلغ الدقيق للتحويل',
    walletAddress: 'عنوان المحفظة المستلمة',
    memoLabel: 'Memo / Tag (إلزامي)',
    copy: 'نسخ',
    copied: 'تم النسخ ✓',
    sendOnlyWarningPrefix: 'أرسل فقط عملة',
    sendOnlyWarningMid: 'عبر شبكة',
    sendOnlyWarningSuffix: 'أي إرسال عبر شبكة خاطئة قد يؤدي إلى فقدان المبلغ.',
    demoBannerTitle: 'وضع المعاينة (Demo)',
    demoBannerDesc: 'لم يتم إضافة عنوان محفظة حقيقي لهذه العملة بعد. يمكنك إضافته من لوحة التحكم ← الإعدادات ← العملات الرقمية.',
    txHashLabel: 'معرّف المعاملة TXID (اختياري لتسريع التأكيد)',
    txHashPh: 'الصق رابط أو هاش التحويل هنا...',
    txHashErr: 'صيغة TXID غير صالحة (أحرف وأرقام إنجليزية فقط، 16+ خانة)',
    confirmSentBtn: 'لقد أتممت التحويل ✓',
    submitting: 'جارٍ تسجيل الطلب...',
    expiredTitle: 'انتهت صلاحية تثبيت السعر',
    refreshRateBtn: 'تحديث السعر والمحاولة مجدداً',
    verifyTitle: 'جارٍ التحقق من المعاملة على الشبكة',
    verifyDesc: 'تم تسجيل طلبك بنجاح! نتحقق الآن من وصول التحويل وسيتم شحن الماسات تلقائياً فور التأكيد.',
    step1: 'إنشاء فاتورة الدفع المشفّرة',
    step2: 'تسجيل إشعار التحويل',
    step3: 'انتظار تأكيد الشبكة والدعم',
    step4: 'شحن الماسات تلقائياً لحسابك',
    orderRef: 'رقم الطلب',
    confirmedMsg: '✅ تم تأكيد الدفع! جارٍ تحويلك لصفحة الطلب...',
    waitingMsg: 'في انتظار تأكيد الشبكة… يتم الفحص تلقائياً',
    rejectedTitle: 'تم رفض العملية',
    rejectedDesc: 'تعذر تأكيد استلام التحويل من قبل فريق المراجعة. يرجى التأكد من المبلغ والشبكة ثم إعادة المحاولة.',
    rejectedMsg: '❌ تم رفض الطلب من قبل فريق التأكيد.',
    retryBtn: 'إعادة المحاولة',
    changeCoinBtn: 'اختيار عملة أخرى',
    secureNote: 'دفع مباشر من المحفظة · بدون مشاركة بيانات بنكية · تشفير SSL',
  },
  en: {
    selectTitle: 'Select Cryptocurrency',
    selectSubtitle: 'Live exchange rates · Zero hidden fees',
    liveRate: 'Live Rates',
    refRate: 'Reference Rates',
    popular: 'Popular',
    recommended: 'Recommended',
    networkTitle: 'Choose Network',
    estFee: 'Est. Fee',
    estSpeed: 'Speed',
    youPay: 'Amount Due',
    rateLock: 'Rate locked for',
    continueBtn: 'Continue to Invoice →',
    backBtn: '← Back',
    scanQr: 'Scan QR with your wallet app',
    exactAmount: 'Exact Amount to Send',
    walletAddress: 'Deposit Wallet Address',
    memoLabel: 'Memo / Tag (Required)',
    copy: 'Copy',
    copied: 'Copied ✓',
    sendOnlyWarningPrefix: 'Send only',
    sendOnlyWarningMid: 'on the',
    sendOnlyWarningSuffix: 'network. Sending over the wrong network may result in lost funds.',
    demoBannerTitle: 'Preview / Demo Mode',
    demoBannerDesc: 'No live receiving address is configured for this coin yet. Configure it in Dashboard → Settings → Cryptocurrency.',
    txHashLabel: 'Transaction Hash / TXID (optional, speeds up confirmation)',
    txHashPh: 'Paste your transaction hash here...',
    txHashErr: 'Invalid TXID format (alphanumeric only, 16+ characters)',
    confirmSentBtn: 'I Have Sent the Payment ✓',
    submitting: 'Submitting order...',
    expiredTitle: 'Rate lock expired',
    refreshRateBtn: 'Refresh Rate & Retry',
    verifyTitle: 'Verifying Transaction On-Chain',
    verifyDesc: 'Your order is registered! We are verifying your transfer and will dispatch diamonds automatically once confirmed.',
    step1: 'Encrypted invoice created',
    step2: 'Transfer notice received',
    step3: 'Awaiting network & support confirmation',
    step4: 'Automatic diamond delivery',
    orderRef: 'Order ID',
    confirmedMsg: '✅ Payment confirmed! Redirecting to your order...',
    waitingMsg: 'Waiting for confirmation… auto-checking',
    rejectedTitle: 'Payment Rejected',
    rejectedDesc: 'Our verification team could not confirm your transfer. Please verify the amount and network, then try again.',
    rejectedMsg: '❌ This order was rejected by the confirmation team.',
    retryBtn: 'Try Again',
    changeCoinBtn: 'Choose Another Coin',
    secureNote: 'Wallet-to-wallet · No card details required · SSL secured',
  },
  fr: {
    selectTitle: 'Choisir une Cryptomonnaie',
    selectSubtitle: 'Taux en temps réel · Zéro frais cachés',
    liveRate: 'Taux en direct',
    refRate: 'Taux de référence',
    popular: 'Populaire',
    recommended: 'Recommandé',
    networkTitle: 'Choisir le Réseau',
    estFee: 'Frais est.',
    estSpeed: 'Vitesse',
    youPay: 'Montant dû',
    rateLock: 'Taux bloqué pendant',
    continueBtn: 'Continuer vers la facture →',
    backBtn: '← Retour',
    scanQr: 'Scannez le QR depuis votre portefeuille',
    exactAmount: 'Montant exact à envoyer',
    walletAddress: 'Adresse du portefeuille',
    memoLabel: 'Mémo / Tag (Requis)',
    copy: 'Copier',
    copied: 'Copié ✓',
    sendOnlyWarningPrefix: 'Envoyez uniquement du',
    sendOnlyWarningMid: 'sur le réseau',
    sendOnlyWarningSuffix: 'Tout envoi sur un autre réseau peut entraîner la perte des fonds.',
    demoBannerTitle: 'Mode Aperçu (Démo)',
    demoBannerDesc: 'Aucune adresse de réception réelle n’est configurée. Ajoutez-la dans Tableau de bord → Paramètres → Cryptomonnaies.',
    txHashLabel: 'Hash de transaction / TXID (optionnel)',
    txHashPh: 'Collez votre TXID ici...',
    txHashErr: 'Format TXID invalide (alphanumérique, 16+ caractères)',
    confirmSentBtn: "J'ai envoyé le paiement ✓",
    submitting: 'Envoi de la commande...',
    expiredTitle: 'Taux expiré',
    refreshRateBtn: 'Actualiser le taux',
    verifyTitle: 'Vérification sur la Blockchain',
    verifyDesc: 'Votre commande est enregistrée ! Nous vérifions votre transfert avant livraison automatique.',
    step1: 'Facture chiffrée créée',
    step2: 'Notification de transfert reçue',
    step3: 'En attente de confirmation réseau',
    step4: 'Livraison automatique des diamants',
    orderRef: 'N° Commande',
    confirmedMsg: '✅ Paiement confirmé ! Redirection en cours...',
    waitingMsg: 'En attente de confirmation… vérification auto',
    rejectedTitle: 'Paiement refusé',
    rejectedDesc: "Notre équipe n'a pas pu confirmer votre transfert. Vérifiez le montant et le réseau puis réessayez.",
    rejectedMsg: '❌ Cette commande a été refusée par l’équipe de confirmation.',
    retryBtn: 'Réessayer',
    changeCoinBtn: 'Choisir une autre crypto',
    secureNote: 'Direct portefeuille · Sans carte bancaire · Sécurisé SSL',
  },
  es: {
    selectTitle: 'Selecciona Criptomoneda',
    selectSubtitle: 'Tasas en vivo · Sin comisiones ocultas',
    liveRate: 'Tasa en vivo',
    refRate: 'Tasa de referencia',
    popular: 'Popular',
    recommended: 'Recomendado',
    networkTitle: 'Elegir Red',
    estFee: 'Comisión est.',
    estSpeed: 'Velocidad',
    youPay: 'Total a pagar',
    rateLock: 'Tasa bloqueada por',
    continueBtn: 'Continuar a la factura →',
    backBtn: '← Volver',
    scanQr: 'Escanea el QR con tu billetera',
    exactAmount: 'Monto exacto a enviar',
    walletAddress: 'Dirección de la billetera',
    memoLabel: 'Memo / Tag (Requerido)',
    copy: 'Copiar',
    copied: 'Copiado ✓',
    sendOnlyWarningPrefix: 'Envía únicamente',
    sendOnlyWarningMid: 'en la red',
    sendOnlyWarningSuffix: 'Enviar en otra red puede causar pérdida de fondos.',
    demoBannerTitle: 'Modo Vista Previa (Demo)',
    demoBannerDesc: 'Aún no hay una dirección real configurada. Configúrala en Panel → Ajustes → Criptomonedas.',
    txHashLabel: 'Hash de transacción / TXID (opcional)',
    txHashPh: 'Pega tu TXID aquí...',
    txHashErr: 'Formato TXID inválido (alfanumérico, 16+ caracteres)',
    confirmSentBtn: 'Ya envié el pago ✓',
    submitting: 'Registrando pedido...',
    expiredTitle: 'Tasa expirada',
    refreshRateBtn: 'Actualizar tasa',
    verifyTitle: 'Verificando en la Blockchain',
    verifyDesc: '¡Pedido registrado! Estamos verificando la transferencia para entregar los diamantes automáticamente.',
    step1: 'Factura cifrada creada',
    step2: 'Aviso de transferencia recibido',
    step3: 'Esperando confirmación de red',
    step4: 'Entrega automática de diamantes',
    orderRef: 'ID Pedido',
    confirmedMsg: '✅ ¡Pago confirmado! Redirigiendo...',
    waitingMsg: 'Esperando confirmación… comprobación auto',
    rejectedTitle: 'Pago rechazado',
    rejectedDesc: 'Nuestro equipo no pudo confirmar tu transferencia. Verifica el monto y la red e inténtalo de nuevo.',
    rejectedMsg: '❌ Este pedido fue rechazado por el equipo de confirmación.',
    retryBtn: 'Reintentar',
    changeCoinBtn: 'Elegir otra cripto',
    secureNote: 'Directo entre billeteras · Sin tarjeta · SSL seguro',
  },
  pt: {
    selectTitle: 'Escolha a Criptomoeda',
    selectSubtitle: 'Taxas em tempo real · Sem taxas ocultas',
    liveRate: 'Taxa ao vivo',
    refRate: 'Taxa de referência',
    popular: 'Popular',
    recommended: 'Recomendado',
    networkTitle: 'Escolha a Rede',
    estFee: 'Taxa est.',
    estSpeed: 'Velocidade',
    youPay: 'Valor a pagar',
    rateLock: 'Cotação travada por',
    continueBtn: 'Continuar para fatura →',
    backBtn: '← Voltar',
    scanQr: 'Escaneie o QR com sua carteira',
    exactAmount: 'Valor exato a enviar',
    walletAddress: 'Endereço da carteira',
    memoLabel: 'Memo / Tag (Obrigatório)',
    copy: 'Copiar',
    copied: 'Copiado ✓',
    sendOnlyWarningPrefix: 'Envie apenas',
    sendOnlyWarningMid: 'na rede',
    sendOnlyWarningSuffix: 'Enviar em outra rede pode resultar em perda dos fundos.',
    demoBannerTitle: 'Modo Demonstração',
    demoBannerDesc: 'Nenhum endereço real configurado ainda. Configure em Painel → Configurações → Criptomoedas.',
    txHashLabel: 'Hash da transação / TXID (opcional)',
    txHashPh: 'Cole seu TXID aqui...',
    txHashErr: 'Formato TXID inválido (alfanumérico, 16+ caracteres)',
    confirmSentBtn: 'Já enviei o pagamento ✓',
    submitting: 'Registrando pedido...',
    expiredTitle: 'Cotação expirada',
    refreshRateBtn: 'Atualizar cotação',
    verifyTitle: 'Verificando na Blockchain',
    verifyDesc: 'Pedido registrado! Estamos verificando a transferência para liberar os diamantes automaticamente.',
    step1: 'Fatura criptografada criada',
    step2: 'Aviso de transferência recebido',
    step3: 'Aguardando confirmação da rede',
    step4: 'Entrega automática de diamantes',
    orderRef: 'ID Pedido',
    confirmedMsg: '✅ Pagamento confirmado! Redirecionando...',
    waitingMsg: 'Aguardando confirmação… verificação auto',
    rejectedTitle: 'Pagamento recusado',
    rejectedDesc: 'Nossa equipe não pôde confirmar sua transferência. Verifique o valor e a rede e tente novamente.',
    rejectedMsg: '❌ Este pedido foi recusado pela equipe de confirmação.',
    retryBtn: 'Tentar novamente',
    changeCoinBtn: 'Escolher outra cripto',
    secureNote: 'Carteira para carteira · Sem cartão · Protegido por SSL',
  },
};

const INVOICE_LOCK_SECONDS = 15 * 60; // 15 minutes

interface CryptoPaymentStepProps {
  packageId: string;
  diamonds: number;
  priceUsd: number;
  formattedFiatPrice: string;
  playerId: string;
  fullName: string;
  email: string;
  phone: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  language: string;
  onBackToPersonal: () => void;
  onConfirmed: (orderId: string) => void;
  onStageChange?: (stage: 'select' | 'invoice' | 'verifying') => void;
}

type CryptoStage = 'select' | 'invoice' | 'verifying';

export default function CryptoPaymentStep({
  packageId,
  diamonds,
  priceUsd,
  formattedFiatPrice,
  playerId,
  fullName,
  email,
  phone,
  countryName,
  currency,
  currencySymbol,
  language,
  onBackToPersonal,
  onConfirmed,
  onStageChange,
}: CryptoPaymentStepProps) {
  const L = COPY[language as keyof typeof COPY] || COPY.en;

  const [stage, setStage] = useState<CryptoStage>('select');
  const [rates, setRates] = useState<Record<CryptoSymbol, number>>(getFallbackCryptoRates);
  const [rateSource, setRateSource] = useState<'live' | 'fallback'>('fallback');
  const [ratesLoading, setRatesLoading] = useState(true);
  const [wallets, setWallets] = useState<CryptoWalletSetting[]>(DEFAULT_CRYPTO_WALLETS);

  const [selectedSymbol, setSelectedSymbol] = useState<CryptoSymbol>('USDT');
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>('TRC20');
  const [timeLeft, setTimeLeft] = useState(INVOICE_LOCK_SECONDS);
  const [copiedKey, setCopiedKey] = useState<'amount' | 'address' | 'memo' | 'orderId' | null>(null);
  const [txHash, setTxHash] = useState('');
  const [txErr, setTxErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [rejected, setRejected] = useState(false);
  const autoConfirmRef = useRef(false);

  const setStageSynced = useCallback((next: CryptoStage) => {
    setStage(next);
    onStageChange?.(next);
  }, [onStageChange]);

  const fetchRates = useCallback(async () => {
    setRatesLoading(true);
    try {
      const res = await fetch('/api/crypto-rates', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json() as { rates: Record<CryptoSymbol, number>; source: 'live' | 'fallback' };
        if (data.rates) {
          setRates(data.rates);
          setRateSource(data.source);
        }
      }
    } catch {
      /* keep fallback */
    } finally {
      setRatesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRates();
    getClientSettings()
      .then((s) => {
        if (s?.cryptoWallets && Array.isArray(s.cryptoWallets) && s.cryptoWallets.length > 0) {
          setWallets(s.cryptoWallets);
        }
      })
      .catch(() => { /* keep defaults */ });
  }, [fetchRates]);

  // Countdown while on invoice stage
  useEffect(() => {
    if (stage !== 'invoice') return;
    const t = setInterval(() => {
      setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [stage]);

  // Filter enabled assets based on wallet settings
  const enabledWallets = wallets.filter(w => w.enabled);
  const visibleAssets = CRYPTO_ASSETS.filter(asset =>
    enabledWallets.some(w => w.symbol === asset.symbol),
  );
  const assetsToRender = visibleAssets.length > 0 ? visibleAssets : CRYPTO_ASSETS;

  const activeAsset = getCryptoAsset(selectedSymbol);
  const availableNetworks = activeAsset.networks.filter(n =>
    enabledWallets.some(w => w.symbol === activeAsset.symbol && w.networkId === n.id),
  );
  const networksToRender = availableNetworks.length > 0 ? availableNetworks : activeAsset.networks;
  const activeNetwork = networksToRender.find(n => n.id === selectedNetworkId) ?? getCryptoNetwork(selectedSymbol, selectedNetworkId);

  const walletConfig = wallets.find(
    w => w.symbol === activeAsset.symbol && w.networkId === activeNetwork.id,
  );
  const realAddress = walletConfig?.address?.trim() || '';
  const isDemoWallet = !realAddress;
  const displayAddress = realAddress || `DEMO-${activeAsset.symbol}-${activeNetwork.id}-CONFIGURE-IN-DASHBOARD`;
  const displayMemo = walletConfig?.memo?.trim() || '';

  const activeRate = rates[activeAsset.symbol] || activeAsset.fallbackRateUsd;
  const cryptoAmount = formatCryptoAmount(priceUsd, activeRate, activeAsset);
  const qrValue = buildPaymentQrValue(activeAsset, displayAddress, cryptoAmount);

  const handleSelectAsset = (symbol: CryptoSymbol) => {
    setSelectedSymbol(symbol);
    const asset = getCryptoAsset(symbol);
    const firstEnabled = asset.networks.find(n =>
      enabledWallets.some(w => w.symbol === symbol && w.networkId === n.id),
    );
    setSelectedNetworkId((firstEnabled ?? asset.networks[0]).id);
  };

  const handleOpenInvoice = () => {
    setTimeLeft(INVOICE_LOCK_SECONDS);
    setTxErr('');
    setStageSynced('invoice');
  };

  const handleRefreshExpired = async () => {
    await fetchRates();
    setTimeLeft(INVOICE_LOCK_SECONDS);
  };

  const copyText = async (value: string, key: 'amount' | 'address' | 'memo' | 'orderId') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(prev => (prev === key ? null : prev)), 2000);
  };

  const handleConfirmSent = async () => {
    const cleanTx = txHash.trim();
    if (!isValidTxHash(cleanTx)) {
      setTxErr(L.txHashErr);
      return;
    }
    setTxErr('');
    setSubmitting(true);
    setConfirmed(false);
    setRejected(false);
    autoConfirmRef.current = false;

    const oid = createCryptoOrderId();
    setOrderId(oid);
    const notesSummary = `Crypto: ${cryptoAmount} ${activeAsset.symbol} (${activeNetwork.label})${cleanTx ? ` | TXID: ${cleanTx}` : ''}${isDemoWallet ? ' | DEMO WALLET' : ''}`;

    try {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: oid,
          playerId,
          diamonds,
          packageId,
          priceUsd,
          currency: currency || 'USD',
          amountPaid: priceUsd,
          fullName,
          email,
          phone,
          country: countryName,
          cardType: `CRYPTO:${activeAsset.symbol}-${activeNetwork.id}`,
          cardLast4: cleanTx ? cleanTx.slice(-4) : activeNetwork.id.slice(0, 4),
          notes: notesSummary,
          status: 'pending',
        }),
      });
    } catch { /* silent */ }

    try {
      await fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: oid,
          paymentMethod: 'crypto',
          cryptoCoin: activeAsset.symbol,
          cryptoNetwork: activeNetwork.label,
          cryptoAmount,
          cryptoWallet: isDemoWallet ? 'Demo Mode (unconfigured)' : realAddress,
          txHash: cleanTx || undefined,
          packageDiamonds: diamonds,
          packagePrice: formattedFiatPrice,
          packageId,
          playerId,
          fullName,
          email,
          phone,
          country: countryName,
          currency,
          language,
          timestamp: new Date().toLocaleString('ar-DZ', { timeZone: 'Africa/Algiers' }),
        }),
      });
    } catch { /* silent */ }

    try {
      await fetch('/api/payment-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: oid,
          playerId,
          diamonds,
          packagePrice: formattedFiatPrice,
          fullName,
          phone,
          email,
          paymentMethod: 'crypto',
          cryptoCoin: activeAsset.symbol,
          cryptoNetwork: activeNetwork.label,
          cryptoAmount,
          cryptoWallet: isDemoWallet ? 'Demo Mode (unconfigured)' : realAddress,
          txHash: cleanTx || undefined,
          currencySymbol,
          reviewMode: true,
        }),
      });
    } catch { /* silent */ }

    setSubmitting(false);
    setStageSynced('verifying');
  };

  // Poll payment-confirm status while verifying
  useEffect(() => {
    if (stage !== 'verifying' || !orderId) return;
    let cancelled = false;

    const triggerConfirmed = async () => {
      if (autoConfirmRef.current || cancelled) return;
      autoConfirmRef.current = true;
      setConfirmed(true);
      if (email) {
        try {
          await fetch('/api/email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: email,
              orderId,
              diamonds,
              playerId,
              fullName: fullName || undefined,
              priceUsd,
              currency: currency || 'USD',
              lang: language || 'en',
            }),
          });
        } catch { /* silent */ }
      }
      setTimeout(() => onConfirmed(orderId), 1600);
    };

    const poll = async () => {
      if (cancelled || autoConfirmRef.current) return;
      try {
        const res = await fetch(`/api/payment-confirm?orderId=${encodeURIComponent(orderId)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json() as { confirmed?: boolean; rejected?: boolean; status?: string };
        if (data.confirmed || data.status === 'confirmed') {
          await triggerConfirmed();
        } else if (data.rejected || data.status === 'rejected' || data.status === 'failed') {
          autoConfirmRef.current = true;
          setRejected(true);
          clearInterval(interval);
        }
      } catch { /* ignore */ }
    };

    poll();
    const interval = setInterval(poll, 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [stage, orderId, email, diamonds, playerId, fullName, priceUsd, currency, language, onConfirmed]);

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const formattedTimer = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const timerPercent = Math.max(0, Math.min(100, (timeLeft / INVOICE_LOCK_SECONDS) * 100));

  /* ══════════════════════════════════════════
     STAGE 1: COIN & NETWORK PICKER
  ══════════════════════════════════════════ */
  if (stage === 'select') {
    return (
      <div className="space-y-4">
        {/* Header row */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#E8E4DE]">{L.selectTitle}</h3>
            <p className="text-[11px] text-[#A8A298] mt-0.5">{L.selectSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={fetchRates}
            className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${ratesLoading ? 'animate-ping' : 'animate-pulse'}`} />
            {rateSource === 'live' ? L.liveRate : L.refRate}
          </button>
        </div>

        {/* Asset Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {assetsToRender.map((asset) => {
            const isSelected = asset.symbol === selectedSymbol;
            const rate = rates[asset.symbol] || asset.fallbackRateUsd;
            const converted = formatCryptoAmount(priceUsd, rate, asset);
            return (
              <button
                key={asset.symbol}
                type="button"
                onClick={() => handleSelectAsset(asset.symbol)}
                className={`relative text-start rounded-2xl p-3 border transition-all cursor-pointer group ${
                  isSelected
                    ? 'bg-[#1A1A1F] border-[#F5A623] shadow-[0_0_20px_rgba(245,166,35,0.16)]'
                    : 'bg-[#141418] border-[#1F1F24] hover:border-[#F5A623]/40 hover:bg-[#18181D]'
                }`}
              >
                {asset.symbol === 'USDT' && (
                  <span className="absolute -top-2 end-2.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#26A17B] text-white shadow">
                    {L.popular}
                  </span>
                )}
                <div className="flex items-center gap-2.5">
                  <div className="shrink-0 transition-transform group-hover:scale-105">
                    <CryptoIcon symbol={asset.symbol} className="w-8 h-8" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-bold text-[#E8E4DE]">{asset.symbol}</span>
                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-[#F5A623] text-[#0A0A0B] flex items-center justify-center text-[10px] font-black">
                          ✓
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#A8A298] truncate">{asset.name}</div>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-[#1F1F24] flex items-baseline justify-between gap-1" dir="ltr">
                  <span className={`font-mono text-xs font-bold tabular-nums ${isSelected ? 'text-[#F5A623]' : 'text-[#E8E4DE]'}`}>
                    {converted}
                  </span>
                  <span className="text-[10px] text-[#A8A298]/70 font-mono">
                    {asset.symbol}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Network selector */}
        <div className="bg-[#141418] border border-[#1F1F24] rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#A8A298]">{L.networkTitle}</span>
            <span className="text-[10px] font-mono text-[#A8A298]/70">{activeNetwork.chainName}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {networksToRender.map((net) => {
              const active = net.id === activeNetwork.id;
              return (
                <button
                  key={net.id}
                  type="button"
                  onClick={() => setSelectedNetworkId(net.id)}
                  className={`flex-1 min-w-[92px] rounded-xl px-3 py-2 border text-center transition-all cursor-pointer ${
                    active
                      ? 'bg-[#F5A623]/12 border-[#F5A623]/60 text-[#F5A623]'
                      : 'bg-[#1A1A1F] border-[#1F1F24] text-[#A8A298] hover:border-[#F5A623]/30 hover:text-[#E8E4DE]'
                  }`}
                >
                  <div className="text-xs font-bold font-mono flex items-center justify-center gap-1">
                    {net.label}
                  </div>
                  <div className="text-[10px] opacity-75 mt-0.5" dir="ltr">
                    {net.speedHint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Quote Summary */}
        <div
          className="rounded-2xl p-3.5 border flex items-center justify-between gap-3"
          style={{ background: activeAsset.bgTint, borderColor: activeAsset.borderTint }}
        >
          <div className="flex items-center gap-2.5">
            <CryptoIcon symbol={activeAsset.symbol} className="w-7 h-7 shrink-0" />
            <div>
              <div className="text-[10px] text-[#A8A298]">{L.youPay}</div>
              <div className="text-sm font-bold text-[#E8E4DE] font-mono" dir="ltr">
                {cryptoAmount} {activeAsset.symbol}
              </div>
            </div>
          </div>
          <div className="text-end">
            <div className="text-[10px] text-[#A8A298]">{L.estSpeed}</div>
            <div className="text-xs font-semibold text-[#E8E4DE] font-mono" dir="ltr">
              {activeNetwork.speedHint}
            </div>
          </div>
        </div>

        {/* Security Strip */}
        <div className="flex items-center justify-center gap-2 text-[10px] text-[#A8A298]/70">
          <svg className="w-3.5 h-3.5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span>{L.secureNote}</span>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onBackToPersonal}
            className="flex-1 py-3.5 rounded-xl font-medium text-sm bg-[#1A1A1F] border border-[#1F1F24] text-[#A8A298] hover:text-[#E8E4DE] transition-colors cursor-pointer"
          >
            {L.backBtn}
          </button>
          <button
            type="button"
            onClick={handleOpenInvoice}
            className="flex-[2] btn-gold gold-glow py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {L.continueBtn}
          </button>
        </div>
      </div>
    );
  }

  /* ══════════════════════════════════════════
     STAGE 2: INVOICE / QR / ADDRESS
  ══════════════════════════════════════════ */
  if (stage === 'invoice') {
    const expired = timeLeft === 0;
    const lowTime = timeLeft <= 120;

    return (
      <div className="space-y-4">
        {/* Top invoice header + timer bar */}
        <div className="bg-[#141418] border border-[#1F1F24] rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CryptoIcon symbol={activeAsset.symbol} className="w-8 h-8" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-[#E8E4DE]">{activeAsset.symbol}</span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#F5A623]/15 border border-[#F5A623]/30 text-[#F5A623]">
                    {activeNetwork.label}
                  </span>
                </div>
                <div className="text-[10px] text-[#A8A298]">{activeNetwork.chainName}</div>
              </div>
            </div>
            <div className="text-end">
              <div className="text-[10px] text-[#A8A298]">{L.rateLock}</div>
              <div className={`font-mono text-sm font-bold tabular-nums ${expired || lowTime ? 'text-red-400' : 'text-[#F5A623]'}`} dir="ltr">
                {formattedTimer}
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full bg-[#1F1F24] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${expired || lowTime ? 'bg-red-500' : 'bg-gradient-to-r from-[#F5A623] to-[#FF6B2B]'}`}
              style={{ width: `${timerPercent}%` }}
            />
          </div>
        </div>

        {isDemoWallet && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5">
            <span className="text-base leading-none mt-0.5">🧪</span>
            <div>
              <p className="text-[11px] font-bold text-amber-400">{L.demoBannerTitle}</p>
              <p className="text-[10px] text-amber-200/80 leading-relaxed mt-0.5">{L.demoBannerDesc}</p>
            </div>
          </div>
        )}

        {/* Expired overlay card */}
        {expired ? (
          <div className="bg-[#141418] border border-red-500/30 rounded-2xl p-6 text-center space-y-3">
            <div className="text-3xl">⏱️</div>
            <p className="text-sm font-bold text-red-400">{L.expiredTitle}</p>
            <button
              type="button"
              onClick={handleRefreshExpired}
              className="btn-gold px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              {L.refreshRateBtn}
            </button>
          </div>
        ) : (
          <>
            {/* QR Code */}
            <div className="flex flex-col items-center py-2">
              <div className="relative p-3.5 bg-white rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.45)] border-2 border-[#F5A623]/40">
                <QRCodeSVG
                  value={qrValue}
                  size={156}
                  level="H"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#0A0A0B"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-9 h-9 rounded-full bg-white p-0.5 shadow-md flex items-center justify-center">
                    <CryptoIcon symbol={activeAsset.symbol} className="w-8 h-8" />
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-[#A8A298] mt-2.5">{L.scanQr}</p>
            </div>

            {/* Exact Amount Box */}
            <div className="bg-[#141418] border border-[#1F1F24] rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[#A8A298] mb-0.5">{L.exactAmount}</div>
                <div className="font-mono text-base font-bold text-[#F5A623] truncate" dir="ltr">
                  {cryptoAmount} <span className="text-xs text-[#E8E4DE]">{activeAsset.symbol}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyText(cryptoAmount, 'amount')}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                  copiedKey === 'amount'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : 'bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50 hover:text-[#F5A623]'
                }`}
              >
                {copiedKey === 'amount' ? L.copied : L.copy}
              </button>
            </div>

            {/* Wallet Address Box */}
            <div className="bg-[#141418] border border-[#1F1F24] rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#A8A298]">{L.walletAddress}</span>
                <button
                  type="button"
                  onClick={() => copyText(displayAddress, 'address')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                    copiedKey === 'address'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                      : 'bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50 hover:text-[#F5A623]'
                  }`}
                >
                  {copiedKey === 'address' ? L.copied : L.copy}
                </button>
              </div>
              <div
                dir="ltr"
                className="font-mono text-[11px] text-[#E8E4DE] break-all bg-[#0A0A0B] border border-[#1F1F24] rounded-lg px-3 py-2 select-all"
              >
                {displayAddress}
              </div>
            </div>

            {/* Optional Memo/Tag */}
            {displayMemo && (
              <div className="bg-[#141418] border border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-amber-400 font-semibold">{L.memoLabel}</div>
                  <div className="font-mono text-sm font-bold text-[#E8E4DE]" dir="ltr">{displayMemo}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(displayMemo, 'memo')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                    copiedKey === 'memo'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                      : 'bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50'
                  }`}
                >
                  {copiedKey === 'memo' ? L.copied : L.copy}
                </button>
              </div>
            )}

            {/* Network safety warning */}
            <div className="rounded-xl border border-[#F5A623]/25 bg-[#F5A623]/5 px-3 py-2 text-[11px] text-[#E8E4DE]/85 leading-relaxed flex items-start gap-2">
              <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <span>
                {L.sendOnlyWarningPrefix}{' '}
                <strong className="text-[#F5A623]">{activeAsset.symbol}</strong>{' '}
                {L.sendOnlyWarningMid}{' '}
                <strong className="text-[#F5A623]">{activeNetwork.label}</strong>.{' '}
                {L.sendOnlyWarningSuffix}
              </span>
            </div>

            {/* Optional TXID input */}
            <div>
              <label className="block text-[11px] font-medium text-[#A8A298] mb-1.5">{L.txHashLabel}</label>
              <input
                type="text"
                dir="ltr"
                value={txHash}
                onChange={e => { setTxHash(e.target.value); if (txErr) setTxErr(''); }}
                placeholder={L.txHashPh}
                className={`w-full bg-[#1A1A1F] border rounded-xl px-3.5 py-2.5 text-[#E8E4DE] placeholder-[#A8A298]/40 focus:outline-none focus:ring-1 transition-all text-xs font-mono ${
                  txErr ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20' : 'border-[#1F1F24] focus:border-[#F5A623]/50 focus:ring-[#F5A623]/20'
                }`}
              />
              {txErr && <p className="text-red-400 text-[10px] mt-1">⚠️ {txErr}</p>}
            </div>

            {/* CTA Buttons */}
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStageSynced('select')}
                className="flex-1 py-3.5 rounded-xl font-medium text-sm bg-[#1A1A1F] border border-[#1F1F24] text-[#A8A298] hover:text-[#E8E4DE] transition-colors cursor-pointer"
              >
                {L.backBtn}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSent}
                className="flex-[2] btn-gold gold-glow py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    {L.submitting}
                  </>
                ) : (
                  L.confirmSentBtn
                )}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  const handleRetryFromRejected = (target: 'invoice' | 'select') => {
    setRejected(false);
    setConfirmed(false);
    autoConfirmRef.current = false;
    setTxErr('');
    if (target === 'invoice') {
      setTimeLeft(INVOICE_LOCK_SECONDS);
    }
    setStageSynced(target);
  };

  /* ══════════════════════════════════════════
     STAGE 3: ON-CHAIN VERIFICATION
  ══════════════════════════════════════════ */
  const stepsList = [
    { label: L.step1, done: true, failed: false, active: false },
    { label: L.step2, done: true, failed: false, active: false },
    { label: L.step3, done: confirmed, failed: rejected, active: !confirmed && !rejected },
    { label: L.step4, done: confirmed, failed: false, active: false },
  ];

  return (
    <div className="py-4 space-y-5 text-center">
      {/* Animated blockchain verification / result emblem */}
      <div className="relative w-24 h-24 mx-auto">
        <div className={`w-24 h-24 rounded-full border-4 ${
          confirmed ? 'border-emerald-500/30' : rejected ? 'border-red-500/35' : 'border-[#1F1F24]'
        } absolute`} />
        {!confirmed && !rejected && (
          <div className="w-24 h-24 rounded-full border-4 border-transparent border-t-[#F5A623] border-r-[#FF6B2B]/50 absolute animate-spin" />
        )}
        <div className={`absolute inset-2 rounded-full flex items-center justify-center transition-all ${
          confirmed
            ? 'bg-emerald-500/15 border border-emerald-500/40'
            : rejected
              ? 'bg-red-500/15 border border-red-500/40'
              : 'bg-[#1A1A1F] border border-[#1F1F24]'
        }`}>
          {confirmed ? (
            <svg className="w-9 h-9 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : rejected ? (
            <svg className="w-9 h-9 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <CryptoIcon symbol={activeAsset.symbol} className="w-11 h-11" />
          )}
        </div>
      </div>

      <div>
        <h3 className={`text-lg font-bold mb-1.5 ${rejected ? 'text-red-400' : 'text-[#E8E4DE]'}`}>
          {rejected ? L.rejectedTitle : L.verifyTitle}
        </h3>
        <p className="text-xs text-[#A8A298] leading-relaxed max-w-xs mx-auto">
          {rejected ? L.rejectedDesc : L.verifyDesc}
        </p>
      </div>

      {/* Summary Pill */}
      <div className="bg-[#141418] border border-[#1F1F24] rounded-2xl p-3.5 text-start space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#A8A298]">{L.orderRef}</span>
          <button
            type="button"
            onClick={() => copyText(orderId, 'orderId')}
            className="font-mono font-bold text-[#E8E4DE] hover:text-[#F5A623] transition-colors cursor-pointer"
            dir="ltr"
          >
            {orderId} {copiedKey === 'orderId' ? '✓' : '⧉'}
          </button>
        </div>
        <div className="flex items-center justify-between text-xs pt-2 border-t border-[#1F1F24]">
          <span className="text-[#A8A298]">{L.youPay}</span>
          <span className="font-mono font-bold text-[#F5A623]" dir="ltr">
            {cryptoAmount} {activeAsset.symbol} ({activeNetwork.label})
          </span>
        </div>
        {txHash.trim() && (
          <div className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-[#1F1F24]">
            <span className="text-[#A8A298] shrink-0">TXID</span>
            <span className="font-mono text-[#E8E4DE] truncate max-w-[190px]" dir="ltr">{txHash.trim()}</span>
          </div>
        )}
      </div>

      {/* Progress steps */}
      <div className="bg-[#141418] border border-[#1F1F24] rounded-2xl p-4 text-start space-y-3">
        {stepsList.map((st, idx) => (
          <div key={idx} className="flex items-center gap-3">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
              st.failed
                ? 'bg-red-500 text-white'
                : st.done
                  ? 'bg-emerald-500 text-white'
                  : st.active
                    ? 'bg-[#F5A623]/20 border border-[#F5A623] text-[#F5A623] animate-pulse'
                    : 'bg-[#1A1A1F] border border-[#2A2A32]'
            }`}>
              {st.failed ? (
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : st.done ? (
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : st.active ? (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]" />
              ) : null}
            </div>
            <span className={`text-xs ${
              st.failed
                ? 'text-red-400 font-semibold'
                : st.done
                  ? 'text-emerald-400 font-medium'
                  : st.active
                    ? 'text-[#F5A623] font-semibold'
                    : 'text-[#A8A298]/50'
            }`}>
              {st.label}
            </span>
          </div>
        ))}
      </div>

      <p className={`text-xs font-medium ${confirmed ? 'text-emerald-400' : rejected ? 'text-red-400' : 'text-[#A8A298]'}`}>
        {confirmed ? L.confirmedMsg : rejected ? L.rejectedMsg : L.waitingMsg}
      </p>

      {rejected && (
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleRetryFromRejected('select')}
            className="flex-1 py-3 rounded-xl font-medium text-xs bg-[#1A1A1F] border border-[#1F1F24] text-[#A8A298] hover:text-[#E8E4DE] transition-colors cursor-pointer"
          >
            {L.changeCoinBtn}
          </button>
          <button
            type="button"
            onClick={() => handleRetryFromRejected('invoice')}
            className="flex-[1.5] btn-gold gold-glow py-3 rounded-xl font-bold text-xs transition-all cursor-pointer"
          >
            {L.retryBtn}
          </button>
        </div>
      )}
    </div>
  );
}
