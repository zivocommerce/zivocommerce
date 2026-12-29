export const ADMIN_AUDIT_TIMELINE_PARTITION = "ALL";

/** TTL retention for AdminAuditLog rows. */
export const ADMIN_AUDIT_LOG_TTL_DAYS = 90;

export const ADMIN_AUDIT_ACTOR_TYPE = {
  ADMIN: "ADMIN",
  SYSTEM: "SYSTEM",
  USER: "USER",
} as const;

export const ADMIN_AUDIT_CATEGORY = {
  ORDER: "ORDER",
  PAYMENT: "PAYMENT",
  PAYOUT: "PAYOUT",
  CONFIG: "CONFIG",
  SHIPMENT: "SHIPMENT",
  RETURN: "RETURN",
  USER: "USER",
  SECURITY: "SECURITY",
} as const;

export const ADMIN_AUDIT_ACTION = {
  ORDER_STATUS_UPDATE: "ORDER_STATUS_UPDATE",
  ORDER_PAYMENT_STATUS_UPDATE: "ORDER_PAYMENT_STATUS_UPDATE",
  ORDER_PRICE_UPDATE: "ORDER_PRICE_UPDATE",
  SHIPMENT_CREATE: "SHIPMENT_CREATE",
  SHIPMENT_STATUS_UPDATE: "SHIPMENT_STATUS_UPDATE",
  SHIPMENT_DELETE: "SHIPMENT_DELETE",
  MOCK_PAYMENT_COMPLETE: "MOCK_PAYMENT_COMPLETE",
  STRIPE_PAYMENT_WEBHOOK: "STRIPE_PAYMENT_WEBHOOK",
  PAYPAL_PAYMENT_COMPLETE: "PAYPAL_PAYMENT_COMPLETE",
  PAYPAL_PAYMENT_WEBHOOK: "PAYPAL_PAYMENT_WEBHOOK",
  PAYOUT_APPROVE: "PAYOUT_APPROVE",
  PAYOUT_REJECT: "PAYOUT_REJECT",
  SYSTEM_CONFIG_UPSERT: "SYSTEM_CONFIG_UPSERT",
  USER_DISABLE: "USER_DISABLE",
  USER_ENABLE: "USER_ENABLE",
  USER_DELETE: "USER_DELETE",
  USER_GROUP_CHANGE: "USER_GROUP_CHANGE",
  ADMIN_LOGIN: "ADMIN_LOGIN",
} as const;

export const ADMIN_AUDIT_RESOURCE_TYPE = {
  ORDER: "Order",
  SHIPMENT: "Shipment",
  PAYMENT_INTENT: "PaymentIntent",
  PAYOUT_REQUEST: "PayoutRequest",
  SYSTEM_CONFIG: "SystemConfig",
  USER_PROFILE: "UserProfile",
} as const;

/** SystemConfig keys whose values must never be stored in plaintext. */
export const SECRET_SYSTEM_CONFIG_KEYS = new Set([
  "email.smtpPassword",
  "blog.contentApiToken",
  "auth.turnstile.secret",
]);

export function isSecretSystemConfigKey(key: string): boolean {
  const normalized = key.trim();
  if (SECRET_SYSTEM_CONFIG_KEYS.has(normalized)) return true;
  const lower = normalized.toLowerCase();
  return (
    lower.includes("password") ||
    lower.includes("api_key") ||
    lower.includes("apikey") ||
    lower.endsWith("secret") ||
    lower.includes("token")
  );
}
