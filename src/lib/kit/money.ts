/** Round to 2 decimal places (cents). Avoids float noise like 696.5999999999999. */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** True when both values are finite and equal after cent rounding. */
export function sameMoney(left: unknown, right: unknown): boolean {
  const a = Number(left);
  const b = Number(right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return roundMoney(a) === roundMoney(b);
}

/** Alias used by commission / returns code. */
export const roundCurrency = roundMoney;
