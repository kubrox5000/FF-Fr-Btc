'use client';

import { DiamondPackage, formatPrice } from '@/lib/packages';
import { useGeo } from './GeoProvider';

interface PackageCardProps {
  pkg: DiamondPackage;
  selected: boolean;
  onSelect: (pkg: DiamondPackage) => void;
}

export default function PackageCard({ pkg, selected, onSelect }: PackageCardProps) {
  const { t, currencyRate, currencySymbol } = useGeo();

  return (
    <button
      onClick={() => onSelect(pkg)}
      className={`card-gaming relative w-full h-full flex flex-col justify-between rounded-2xl p-3.5 sm:p-5 text-left transition-all cursor-pointer min-w-0 ${selected ? 'selected' : ''}`}
      aria-pressed={selected}
    >
      {pkg.popular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#F5A623] to-[#FF6B2B] text-[#0A0A0B] text-[10px] sm:text-xs font-bold px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full whitespace-nowrap max-w-[calc(100%-1rem)] truncate">
          {t.packages.popular}
        </div>
      )}
      {pkg.bestValue && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#22c55e] to-[#16a34a] text-white text-[10px] sm:text-xs font-bold px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full whitespace-nowrap max-w-[calc(100%-1rem)] truncate">
          {t.packages.bestValue}
        </div>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 sm:gap-3 mb-2.5 sm:mb-3 min-w-0">
          <div className={`w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl flex items-center justify-center text-xl sm:text-2xl ${selected ? 'bg-gradient-to-br from-[#F5A623]/20 to-[#FF6B2B]/20 border border-[#F5A623]/40' : 'bg-[#1A1A1F] border border-[#1F1F24]'}`}>
            💎
          </div>
          <div className="min-w-0 flex-1">
            <div className={`text-lg sm:text-2xl font-bold leading-tight tabular-nums truncate ${selected ? 'text-[#F5A623]' : 'text-[#E8E4DE]'}`}>
              {pkg.diamonds.toLocaleString('en-US')}
            </div>
            <div className="text-[11px] sm:text-xs text-[#A8A298] truncate">{t.packages.diamonds}</div>
          </div>
        </div>
        {pkg.bonus > 0 && (
          <div className="mb-3 min-w-0">
            <div
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-green-500/15 border border-green-500/30 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-green-400"
              dir="ltr"
            >
              <span className="shrink-0">🎁</span>
              <span className="truncate">+{pkg.bonus.toLocaleString('en-US')} {t.packages.bonus}</span>
            </div>
          </div>
        )}
      </div>
      <div className="mt-auto min-w-0">
        <div className={`text-lg sm:text-xl font-bold tabular-nums ${selected ? 'shimmer-text' : 'text-[#E8E4DE]'}`}>
          {formatPrice(pkg.priceUSD, currencyRate, currencySymbol)}
        </div>
        <div className="text-[11px] sm:text-xs text-[#A8A298] mt-0.5 truncate">≈ ${pkg.priceUSD} USD</div>
        <div className={`mt-3 w-full py-2 rounded-xl text-center text-xs sm:text-sm font-semibold transition-all truncate px-2 ${selected ? 'bg-gradient-to-r from-[#F5A623] to-[#FF6B2B] text-[#0A0A0B]' : 'bg-[#1A1A1F] text-[#A8A298] border border-[#1F1F24]'}`}>
          {selected ? '✓ ' + t.packages.select : t.packages.select}
        </div>
      </div>
    </button>
  );
}
