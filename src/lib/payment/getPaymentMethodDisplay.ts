export type PaymentMethodDisplay = {
  type: "mock" | "stripe" | "paypal";
  labelKey:
    | "settle.tenderSandbox"
    | "settle.tenderTile"
    | "settle.tenderWallet";
};

/** User-visible payment methods. Unknown values are hidden. */
export function getPaymentMethodDisplay(
  method: string | null | undefined,
): PaymentMethodDisplay | null {
  if (method === "mock") {
    return { type: "mock", labelKey: "settle.tenderSandbox" };
  }
  if (method === "stripe") {
    return { type: "stripe", labelKey: "settle.tenderTile" };
  }
  if (method === "paypal") {
    return { type: "paypal", labelKey: "settle.tenderWallet" };
  }
  return null;
}
