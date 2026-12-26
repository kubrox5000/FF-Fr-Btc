'use client';

import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  buildWalletQrValue,
  validateCryptoAddress,
  type CryptoSymbol,
} from '@/lib/crypto';
import { CryptoIcon } from './CryptoIcons';

interface WalletQrCardProps {
  symbol: CryptoSymbol;
  networkId: string;
  networkLabel: string;
  chainName: string;
  address: string;
  memo?: string;
}

export default function WalletQrCard({
  symbol,
  networkId,
  networkLabel,
  chainName,
  address,
  memo,
}: WalletQrCardProps) {
  const qrValue = buildWalletQrValue(address);
  const validation = validateCryptoAddress(symbol, networkId, qrValue);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const smallSvgRef = useRef<HTMLDivElement | null>(null);
  const largeSvgRef = useRef<HTMLDivElement | null>(null);

  if (!qrValue) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrValue);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = qrValue;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadPng = (sourceRef: React.RefObject<HTMLDivElement | null>) => {
    const svgEl = sourceRef.current?.querySelector('svg');
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const size = 600;
      const padding = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `wallet-${symbol.toLowerCase()}-${networkId.toLowerCase()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-2 border-t border-[#1F1F24]">
        {/* Real scannable QR code */}
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title="Click to enlarge QR code"
          className="relative shrink-0 self-start sm:self-center p-2 bg-white rounded-xl border-2 border-[#F5A623]/40 shadow-md hover:scale-[1.03] transition-transform cursor-pointer group"
        >
          <div ref={smallSvgRef} className="leading-none">
            <QRCodeSVG
              value={qrValue}
              size={88}
              level="M"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#0A0A0B"
            />
          </div>
          <span className="absolute inset-0 rounded-xl bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] font-bold text-white">
            Zoom
          </span>
        </button>

        {/* Status & actions */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {validation === 'valid' ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                ✓ Real {networkLabel} QR Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400">
                ⚠ Check {networkLabel} address format
              </span>
            )}
            <span className="text-[10px] text-[#A8A298]/70 font-mono">{chainName}</span>
          </div>

          <p className="text-[11px] text-[#A8A298] leading-snug">
            Scannable directly by Binance, Trust Wallet, MetaMask &amp; mobile wallets.
            {memo?.trim() ? (
              <span className="block text-amber-400/90 mt-0.5 font-mono">
                Memo/Tag: {memo.trim()}
              </span>
            ) : null}
          </p>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50 hover:text-[#F5A623]'
              }`}
            >
              {copied ? 'Copied ✓' : 'Copy Address'}
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPng(smallSvgRef)}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold border bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50 hover:text-[#F5A623] transition-all cursor-pointer"
            >
              Download QR PNG
            </button>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold border bg-[#F5A623]/12 border-[#F5A623]/35 text-[#F5A623] hover:bg-[#F5A623]/20 transition-all cursor-pointer"
            >
              Full Preview
            </button>
          </div>
        </div>
      </div>

      {/* Enlarged QR Modal */}
      {expanded && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setExpanded(false)}
        >
          <div
            className="w-full max-w-sm bg-[#111114] border border-[#F5A623]/30 rounded-3xl p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-start">
                <CryptoIcon symbol={symbol} className="w-8 h-8 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-[#E8E4DE] flex items-center gap-1.5">
                    <span>{symbol}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5A623]/15 border border-[#F5A623]/35 text-[#F5A623]">
                      {networkLabel}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#A8A298]">{chainName}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="w-8 h-8 rounded-full bg-[#1A1A1F] border border-[#2A2A32] text-[#A8A298] hover:text-[#E8E4DE] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="flex justify-center py-1">
              <div
                ref={largeSvgRef}
                className="relative p-4 bg-white rounded-2xl border-2 border-[#F5A623]/40 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
              >
                <QRCodeSVG
                  value={qrValue}
                  size={220}
                  level="H"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#0A0A0B"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-10 h-10 rounded-full bg-white p-0.5 shadow-md flex items-center justify-center">
                    <CryptoIcon symbol={symbol} className="w-9 h-9" />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#0A0A0B] border border-[#1F1F24] rounded-xl px-3 py-2 font-mono text-[11px] text-[#E8E4DE] break-all select-all" dir="ltr">
              {qrValue}
            </div>

            {memo?.trim() && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono" dir="ltr">
                Memo / Tag: {memo.trim()}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="py-2.5 px-3 rounded-xl text-xs font-bold border bg-[#1A1A1F] border-[#2A2A32] text-[#E8E4DE] hover:border-[#F5A623]/50 transition-all cursor-pointer"
              >
                {copied ? 'Copied ✓' : 'Copy Address'}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadPng(largeSvgRef)}
                className="py-2.5 px-3 rounded-xl text-xs font-bold btn-gold transition-all cursor-pointer"
              >
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
