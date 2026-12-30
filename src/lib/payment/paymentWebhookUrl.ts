/**
 * Origin the providers should call: the configured site URL, so the admin
 * shows the shop domain even when opened on the Amplify default domain.
 */
export function resolvePaymentWebhookOrigin(
  siteUrl: string | null | undefined,
  browserOrigin: string | null | undefined,
): string {
  try {
    const url = new URL(siteUrl?.trim() ?? "");
    if (url.protocol === "https:" || url.protocol === "http:")
      return url.origin;
  } catch {
    // Not configured or not an absolute URL.
  }
  return browserOrigin ?? "";
}

export function buildPaymentWebhookUrl(
  provider: "stripe" | "paypal",
  origin: string | null | undefined,
): string {
  const base = origin?.trim().replace(/\/$/, "") ?? "";
  return base + `/api/gen3/payments/${provider}/webhook`;
}
