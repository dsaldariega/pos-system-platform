export const BUSINESS_CURRENCY = "PHP" as const;
export type BusinessCurrency = typeof BUSINESS_CURRENCY;

/** Preserve the existing display format; no change to numeric calculations. */
export function formatMoney(amount: number): string {
  return "₱" + amount.toFixed(2);
}
