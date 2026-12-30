import type { CountryCode, CurrencyCode } from './settings';

const COUNTRY_NAMES: Record<CountryCode, string> = {
  NG: 'Nigeria',
};

const CURRENCY_INFO: Record<CurrencyCode, { name: string; symbol: string }> = {
  NGN: { name: 'Nigerian Naira', symbol: '₦' },
};

export function getCountryName(code: CountryCode): string {
  return COUNTRY_NAMES[code];
}

export function getCurrencyLabel(code: CurrencyCode): string {
  const info = CURRENCY_INFO[code];
  return `${info.name} (${info.symbol})`;
}

/**
 * Formats an amount held in minor units (kobo for NGN) as a currency string.
 * Money is stored as integers to avoid floating-point rounding errors.
 */
export function formatMoney(minorUnits: number, currency: CurrencyCode): string {
  if (!Number.isFinite(minorUnits)) return `${CURRENCY_INFO[currency].symbol}0`;
  const major = Math.round(minorUnits) / 100;
  const formatted = major.toLocaleString('en-NG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${CURRENCY_INFO[currency].symbol}${formatted}`;
}
