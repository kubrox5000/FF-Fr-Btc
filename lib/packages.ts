export interface DiamondPackage {
  id: string;
  diamonds: number;
  bonus: number;
  priceUSD: number;
  popular?: boolean;
  bestValue?: boolean;
}

export const DIAMOND_PACKAGES: DiamondPackage[] = [
  { id: 'pkg_100',   diamonds: 100,   bonus: 50,    priceUSD: 0.49 },
  { id: 'pkg_310',   diamonds: 310,   bonus: 100,   priceUSD: 1.49 },
  { id: 'pkg_520',   diamonds: 520,   bonus: 200,   priceUSD: 2.49, popular: true },
  { id: 'pkg_1060',  diamonds: 1060,  bonus: 400,   priceUSD: 3.49 },
  { id: 'pkg_2180',  diamonds: 2180,  bonus: 800,   priceUSD: 5.49, bestValue: true },
  { id: 'pkg_5600',  diamonds: 5600,  bonus: 2000,  priceUSD: 7.49 },
  { id: 'pkg_7400',  diamonds: 7400,  bonus: 2600,  priceUSD: 9.89 },
  { id: 'pkg_9950',  diamonds: 9950,  bonus: 3500,  priceUSD: 14.89 },
  { id: 'pkg_12500', diamonds: 12500, bonus: 4500,  priceUSD: 19.89 },
  { id: 'pkg_15600', diamonds: 15600, bonus: 5600,  priceUSD: 24.89 },
  { id: 'pkg_18300', diamonds: 18300, bonus: 6600,  priceUSD: 29.89 },
  { id: 'pkg_21000', diamonds: 21000, bonus: 7600,  priceUSD: 34.89 },
  { id: 'pkg_50000', diamonds: 50000, bonus: 18000, priceUSD: 49.89, bestValue: true },
];

export function formatPrice(priceUSD: number, rate: number, symbol: string): string {
  const converted = priceUSD * rate;
  if (converted >= 100) {
    return `${symbol} ${Math.round(converted).toLocaleString('en-US')}`;
  }
  return `${symbol} ${converted.toFixed(2)}`;
}
