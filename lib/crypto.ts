export type CryptoSymbol = 'USDT' | 'USDC' | 'BTC' | 'ETH' | 'BNB' | 'SOL' | 'LTC' | 'TRX';

export interface CryptoNetworkOption {
  id: string;
  label: string;
  chainName: string;
  feeHint: string;
  speedHint: string;
  recommended?: boolean;
  addressHint: string;
  memoLabel?: string;
}

export interface CryptoAssetConfig {
  symbol: CryptoSymbol;
  name: string;
  color: string;
  bgTint: string;
  borderTint: string;
  decimals: number;
  isStablecoin: boolean;
  fallbackRateUsd: number;
  coingeckoId: string;
  uriScheme?: string;
  networks: CryptoNetworkOption[];
}

export interface CryptoWalletSetting {
  id: string;
  symbol: CryptoSymbol;
  networkId: string;
  address: string;
  memo?: string;
  enabled: boolean;
}

export const CRYPTO_ASSETS: CryptoAssetConfig[] = [
  {
    symbol: 'USDT',
    name: 'Tether USD',
    color: '#26A17B',
    bgTint: 'rgba(38, 161, 123, 0.12)',
    borderTint: 'rgba(38, 161, 123, 0.35)',
    decimals: 2,
    isStablecoin: true,
    fallbackRateUsd: 1,
    coingeckoId: 'tether',
    networks: [
      {
        id: 'TRC20',
        label: 'TRC-20',
        chainName: 'TRON Network',
        feeHint: '~$1',
        speedHint: '~1 min',
        recommended: true,
        addressHint: 'Starts with T...',
      },
      {
        id: 'BEP20',
        label: 'BEP-20',
        chainName: 'BNB Smart Chain',
        feeHint: '~$0.10',
        speedHint: '~30 sec',
        recommended: true,
        addressHint: 'Starts with 0x...',
      },
      {
        id: 'ERC20',
        label: 'ERC-20',
        chainName: 'Ethereum',
        feeHint: '~$2–8',
        speedHint: '~2 min',
        addressHint: 'Starts with 0x...',
      },
    ],
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    color: '#2775CA',
    bgTint: 'rgba(39, 117, 202, 0.12)',
    borderTint: 'rgba(39, 117, 202, 0.35)',
    decimals: 2,
    isStablecoin: true,
    fallbackRateUsd: 1,
    coingeckoId: 'usd-coin',
    networks: [
      {
        id: 'BEP20',
        label: 'BEP-20',
        chainName: 'BNB Smart Chain',
        feeHint: '~$0.10',
        speedHint: '~30 sec',
        recommended: true,
        addressHint: 'Starts with 0x...',
      },
      {
        id: 'SOL',
        label: 'Solana',
        chainName: 'Solana Network',
        feeHint: '<$0.01',
        speedHint: '~15 sec',
        addressHint: 'Base58 address',
      },
      {
        id: 'ERC20',
        label: 'ERC-20',
        chainName: 'Ethereum',
        feeHint: '~$2–8',
        speedHint: '~2 min',
        addressHint: 'Starts with 0x...',
      },
    ],
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    color: '#F7931A',
    bgTint: 'rgba(247, 147, 26, 0.12)',
    borderTint: 'rgba(247, 147, 26, 0.35)',
    decimals: 6,
    isStablecoin: false,
    fallbackRateUsd: 95000,
    coingeckoId: 'bitcoin',
    uriScheme: 'bitcoin',
    networks: [
      {
        id: 'BTC',
        label: 'Bitcoin',
        chainName: 'Bitcoin Network (SegWit)',
        feeHint: '~$1–3',
        speedHint: '~10 min',
        recommended: true,
        addressHint: 'bc1... / 1... / 3...',
      },
    ],
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    color: '#627EEA',
    bgTint: 'rgba(98, 126, 234, 0.12)',
    borderTint: 'rgba(98, 126, 234, 0.35)',
    decimals: 5,
    isStablecoin: false,
    fallbackRateUsd: 3300,
    coingeckoId: 'ethereum',
    uriScheme: 'ethereum',
    networks: [
      {
        id: 'ERC20',
        label: 'ERC-20',
        chainName: 'Ethereum Mainnet',
        feeHint: '~$1–5',
        speedHint: '~2 min',
        recommended: true,
        addressHint: 'Starts with 0x...',
      },
    ],
  },
  {
    symbol: 'BNB',
    name: 'BNB',
    color: '#F3BA2F',
    bgTint: 'rgba(243, 186, 47, 0.12)',
    borderTint: 'rgba(243, 186, 47, 0.35)',
    decimals: 4,
    isStablecoin: false,
    fallbackRateUsd: 650,
    coingeckoId: 'binancecoin',
    networks: [
      {
        id: 'BEP20',
        label: 'BEP-20',
        chainName: 'BNB Smart Chain',
        feeHint: '~$0.05',
        speedHint: '~30 sec',
        recommended: true,
        addressHint: 'Starts with 0x...',
      },
    ],
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    color: '#14F195',
    bgTint: 'rgba(20, 241, 149, 0.10)',
    borderTint: 'rgba(20, 241, 149, 0.32)',
    decimals: 4,
    isStablecoin: false,
    fallbackRateUsd: 195,
    coingeckoId: 'solana',
    uriScheme: 'solana',
    networks: [
      {
        id: 'SOL',
        label: 'Solana',
        chainName: 'Solana Mainnet',
        feeHint: '<$0.01',
        speedHint: '~15 sec',
        recommended: true,
        addressHint: 'Base58 address',
      },
    ],
  },
  {
    symbol: 'LTC',
    name: 'Litecoin',
    color: '#A6B0C3',
    bgTint: 'rgba(166, 176, 195, 0.12)',
    borderTint: 'rgba(166, 176, 195, 0.32)',
    decimals: 4,
    isStablecoin: false,
    fallbackRateUsd: 105,
    coingeckoId: 'litecoin',
    uriScheme: 'litecoin',
    networks: [
      {
        id: 'LTC',
        label: 'Litecoin',
        chainName: 'Litecoin Network',
        feeHint: '~$0.02',
        speedHint: '~2 min',
        recommended: true,
        addressHint: 'ltc1... / L... / M...',
      },
    ],
  },
  {
    symbol: 'TRX',
    name: 'TRON',
    color: '#EF0027',
    bgTint: 'rgba(239, 0, 39, 0.12)',
    borderTint: 'rgba(239, 0, 39, 0.32)',
    decimals: 2,
    isStablecoin: false,
    fallbackRateUsd: 0.25,
    coingeckoId: 'tron',
    networks: [
      {
        id: 'TRC20',
        label: 'TRON',
        chainName: 'TRON Mainnet',
        feeHint: '<$0.10',
        speedHint: '~1 min',
        recommended: true,
        addressHint: 'Starts with T...',
      },
    ],
  },
];

export const DEFAULT_CRYPTO_WALLETS: CryptoWalletSetting[] = [
  { id: 'usdt-trc20', symbol: 'USDT', networkId: 'TRC20', address: '', enabled: true },
  { id: 'usdt-bep20', symbol: 'USDT', networkId: 'BEP20', address: '', enabled: true },
  { id: 'usdt-erc20', symbol: 'USDT', networkId: 'ERC20', address: '', enabled: true },
  { id: 'usdc-bep20', symbol: 'USDC', networkId: 'BEP20', address: '', enabled: true },
  { id: 'usdc-sol', symbol: 'USDC', networkId: 'SOL', address: '', enabled: true },
  { id: 'btc-btc', symbol: 'BTC', networkId: 'BTC', address: '', enabled: true },
  { id: 'eth-erc20', symbol: 'ETH', networkId: 'ERC20', address: '', enabled: true },
  { id: 'bnb-bep20', symbol: 'BNB', networkId: 'BEP20', address: '', enabled: true },
  { id: 'sol-sol', symbol: 'SOL', networkId: 'SOL', address: '', enabled: true },
  { id: 'ltc-ltc', symbol: 'LTC', networkId: 'LTC', address: '', enabled: true },
  { id: 'trx-trc20', symbol: 'TRX', networkId: 'TRC20', address: '', enabled: true },
];

export function getFallbackCryptoRates(): Record<CryptoSymbol, number> {
  return CRYPTO_ASSETS.reduce((acc, asset) => {
    acc[asset.symbol] = asset.fallbackRateUsd;
    return acc;
  }, {} as Record<CryptoSymbol, number>);
}

export function getCryptoAsset(symbol: CryptoSymbol): CryptoAssetConfig {
  return CRYPTO_ASSETS.find((a) => a.symbol === symbol) ?? CRYPTO_ASSETS[0];
}

export function getCryptoNetwork(symbol: CryptoSymbol, networkId: string): CryptoNetworkOption {
  const asset = getCryptoAsset(symbol);
  return asset.networks.find((n) => n.id === networkId) ?? asset.networks[0];
}

export function formatCryptoAmount(usdAmount: number, rateUsd: number, asset: CryptoAssetConfig): string {
  if (!Number.isFinite(usdAmount) || !Number.isFinite(rateUsd) || rateUsd <= 0) {
    return '0';
  }
  const raw = usdAmount / rateUsd;
  if (asset.isStablecoin) {
    return raw.toFixed(2);
  }
  const fixed = raw.toFixed(asset.decimals);
  return fixed.replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m)) || fixed;
}

export function formatUsdSpotPrice(price: number): string {
  if (!Number.isFinite(price)) return '$0.00';
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (price >= 10) return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
}

export type CryptoAddressValidation = 'empty' | 'valid' | 'invalid';

export function validateCryptoAddress(
  symbol: CryptoSymbol,
  networkId: string,
  address: string,
): CryptoAddressValidation {
  const clean = address.trim();
  if (!clean) return 'empty';

  const net = networkId.toUpperCase();
  // TRON (TRC-20 USDT / TRX)
  if (net === 'TRC20' || symbol === 'TRX') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(clean) ? 'valid' : 'invalid';
  }
  // EVM chains (ERC-20 / BEP-20)
  if (net === 'ERC20' || net === 'BEP20' || symbol === 'ETH' || symbol === 'BNB') {
    return /^0x[a-fA-F0-9]{40}$/.test(clean) ? 'valid' : 'invalid';
  }
  // Bitcoin
  if (symbol === 'BTC' || net === 'BTC') {
    return /^(bc1[ac-hj-np-z02-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(clean)
      ? 'valid'
      : 'invalid';
  }
  // Solana
  if (symbol === 'SOL' || net === 'SOL') {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(clean) ? 'valid' : 'invalid';
  }
  // Litecoin
  if (symbol === 'LTC' || net === 'LTC') {
    return /^(ltc1[ac-hj-np-z02-9]{25,87}|[LM3][a-km-zA-HJ-NP-Z1-9]{26,34})$/.test(clean)
      ? 'valid'
      : 'invalid';
  }

  return clean.length >= 20 ? 'valid' : 'invalid';
}

export function buildWalletQrValue(address: string): string {
  return address.trim();
}

export function buildPaymentQrValue(
  asset: CryptoAssetConfig,
  address: string,
  amount: string,
): string {
  const clean = address.trim();
  if (!clean) return '';
  if (asset.uriScheme && amount && Number(amount) > 0) {
    if (asset.symbol === 'BTC' || asset.symbol === 'LTC' || asset.symbol === 'SOL') {
      return `${asset.uriScheme}:${clean}?amount=${amount}`;
    }
    return `${asset.uriScheme}:${clean}`;
  }
  return clean;
}

export function isValidTxHash(hash: string): boolean {
  const trimmed = hash.trim();
  if (!trimmed) return true; // optional
  return /^[a-zA-Z0-9]{16,128}$/.test(trimmed);
}

export function createCryptoOrderId(): string {
  return `FF-${Date.now()}`;
}
