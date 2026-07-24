/**
 * Money is stored and passed around in minor units (cents) everywhere —
 * see migration 034. Formatting is the only place it becomes a decimal.
 */
export function formatMoney(cents: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(cents / 100)
  } catch {
    // Intl throws on an unknown currency code rather than degrading.
    return `${(cents / 100).toFixed(2)} ${currency}`
  }
}
