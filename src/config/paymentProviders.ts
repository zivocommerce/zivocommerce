/** Shared payment provider ids, config keys, and helpers (storefront + admin). */

export const PAYMENT_PROVIDERS = ["mock", "stripe", "paypal"] as const;
export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number];

export const PAYMENT_MODES = ["test", "live"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

/** Order.paymentMethod values used at checkout. */
export const PAYMENT_METHODS = ["mock", "stripe", "paypal"] as const;
export type PaymentMethodId = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_INTENT_STATUS = {
  PENDING: "PENDING",
  REQUIRES_ACTION: "REQUIRES_ACTION",
  SUCCEEDED: "SUCCEEDED",
  FAILED: "FAILED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;

export type PaymentIntentStatus =
  (typeof PAYMENT_INTENT_STATUS)[keyof typeof PAYMENT_INTENT_STATUS];

export const PAYMENT_CONFIG_KEYS = {
  mockEnabled: "payment.mock.enabled",
  stripeEnabled: "payment.stripe.enabled",
  stripeMode: "payment.stripe.mode",
  stripeTestPublishableKey: "payment.stripe.test.publishable_key",
  stripeTestSecretKey: "payment.stripe.test.secret_key",
  stripeTestWebhookSecret: "payment.stripe.test.webhook_secret",
  stripeLivePublishableKey: "payment.stripe.live.publishable_key",
  stripeLiveSecretKey: "payment.stripe.live.secret_key",
  stripeLiveWebhookSecret: "payment.stripe.live.webhook_secret",
  paypalEnabled: "payment.paypal.enabled",
  paypalMode: "payment.paypal.mode",
  paypalTestClientId: "payment.paypal.test.client_id",
  paypalTestClientSecret: "payment.paypal.test.client_secret",
  paypalTestWebhookId: "payment.paypal.test.webhook_id",
  paypalLiveClientId: "payment.paypal.live.client_id",
  paypalLiveClientSecret: "payment.paypal.live.client_secret",
  paypalLiveWebhookId: "payment.paypal.live.webhook_id",
} as const;

/** Keys safe for getPublicConfig / storefront. */
export const PAYMENT_PUBLIC_CONFIG_KEYS = [
  PAYMENT_CONFIG_KEYS.mockEnabled,
  PAYMENT_CONFIG_KEYS.stripeEnabled,
  PAYMENT_CONFIG_KEYS.stripeMode,
  PAYMENT_CONFIG_KEYS.stripeTestPublishableKey,
  PAYMENT_CONFIG_KEYS.stripeLivePublishableKey,
  PAYMENT_CONFIG_KEYS.paypalEnabled,
  PAYMENT_CONFIG_KEYS.paypalMode,
  PAYMENT_CONFIG_KEYS.paypalTestClientId,
  PAYMENT_CONFIG_KEYS.paypalLiveClientId,
] as const;

export function isPaymentMethodId(
  value: string | null | undefined,
): value is PaymentMethodId {
  if (!value) return false;
  return (PAYMENT_METHODS as readonly string[]).includes(value);
}

export function paymentMethodToProvider(
  method: string,
): PaymentProviderId | null {
  const normalized = method.trim().toLowerCase();
  if (normalized === "mock") return "mock";
  if (normalized === "stripe") return "stripe";
  if (normalized === "paypal") return "paypal";
  return null;
}

export function isMockPaymentMethod(
  method: string | null | undefined,
): boolean {
  return method?.trim().toLowerCase() === "mock";
}

export function isStripePaymentMethod(
  method: string | null | undefined,
): boolean {
  return method?.trim().toLowerCase() === "stripe";
}

export function isPayPalPaymentMethod(
  method: string | null | undefined,
): boolean {
  return method?.trim().toLowerCase() === "paypal";
}

export function validatePaymentMode(value: string): value is PaymentMode {
  return (PAYMENT_MODES as readonly string[]).includes(value);
}

export function stripePublishablePrefix(mode: PaymentMode): string {
  return mode === "test" ? "pk_test_" : "pk_live_";
}

export function stripeSecretPrefix(mode: PaymentMode): string {
  return mode === "test" ? "sk_test_" : "sk_live_";
}

export function validateStripePublishableKey(
  mode: PaymentMode,
  value: string,
): boolean {
  const trimmed = value.trim();
  return !trimmed || trimmed.startsWith(stripePublishablePrefix(mode));
}

export function validateStripeSecretKey(
  mode: PaymentMode,
  value: string,
): boolean {
  const trimmed = value.trim();
  return !trimmed || trimmed.startsWith(stripeSecretPrefix(mode));
}

/** PayPal REST Client IDs are long tokens that start with A. */
export function looksLikePayPalClientId(value: string): boolean {
  return /^A[A-Za-z0-9_-]{50,}$/.test(value.trim());
}

/**
 * Secret field must not be another Client ID (common paste mistake that
 * yields PayPal "Client Authentication failed").
 */
export function paypalSecretLooksLikeClientId(
  secret: string,
  clientId = "",
): boolean {
  const trimmed = secret.trim();
  if (!trimmed) return false;
  if (clientId.trim() && trimmed === clientId.trim()) return true;
  return looksLikePayPalClientId(trimmed);
}
