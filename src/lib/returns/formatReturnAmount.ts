export function formatReturnAmount(amount: number, currency = "USD"): string {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}
