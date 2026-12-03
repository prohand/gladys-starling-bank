// -----------------------------------------------------------------------------
// Currency helpers: the Gladys unit of a Starling currency, and the formatting
// of an amount for the texts the integration writes itself (widget, messages).
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_UNITS } from '@gladysassistant/integration-sdk';

// Starling accounts are held in pounds, euros or US dollars.
const CURRENCY_UNITS = {
  GBP: DEVICE_FEATURE_UNITS.POUND_STERLING,
  EUR: DEVICE_FEATURE_UNITS.EURO,
  USD: DEVICE_FEATURE_UNITS.DOLLAR,
};

const CURRENCY_SYMBOLS = { GBP: '£', EUR: '€', USD: '$' };

/** Gladys unit of an ISO 4217 currency, `undefined` when Gladys has none. */
export function currencyUnit(currency) {
  return CURRENCY_UNITS[currency];
}

/** Short symbol of a currency (≤ 6 characters, the widget tile limit). */
export function currencySymbol(currency) {
  return CURRENCY_SYMBOLS[currency] ?? String(currency ?? '').slice(0, 6);
}

/** Round to the cent, so a float subtraction never shows 0.30000000000000004. */
export function roundCents(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Format an amount in the user's language, e.g. "£1,234.56" or "1 234,56 £".
 * Falls back to the plain number when the currency or language is unknown.
 */
export function formatAmount(value, currency, language = 'en') {
  if (value === null || value === undefined) {
    return '—';
  }
  try {
    return new Intl.NumberFormat(language || 'en', { style: 'currency', currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency ?? ''}`.trim();
  }
}
