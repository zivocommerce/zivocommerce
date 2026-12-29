import { roundMoney } from "@/lib/kit/money";
import type { StoreCurrency } from "@/config/storeCommerce";

export { roundMoney } from "@/lib/kit/money";

export function multiplyMoney(unitPrice: number, quantity: number): number {
  return roundMoney(unitPrice * quantity);
}

export function sumMoney(...amounts: number[]): number {
  return roundMoney(amounts.reduce((sum, n) => sum + n, 0));
}

/** Grouping/decimals that match on Node and browsers (avoids `$` vs `US$` hydration). */
function formatAmountNumber(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(amount));
}

/** Format a store amount with currency symbol (2 decimal places). */
export function formatMoney(
  amount: number,
  currency?: StoreCurrency | string,
  /** Ignored; amounts stay locale-stable to avoid `$` vs `US$` hydration. */
  locale?: string,
): string;
export function formatMoney(
  amount: number,
  currency: StoreCurrency | string = "USD",
): string {
  const code = (currency || "USD").toUpperCase();
  const number = formatAmountNumber(amount);
  if (code === "USD") return `USD $${number}`;
  if (code === "EUR") return `€${number}`;
  if (code === "HKD") return `HK$${number}`;
  return `${code} ${number}`;
}
