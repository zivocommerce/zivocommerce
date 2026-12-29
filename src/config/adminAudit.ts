export const ADMIN_AUDIT_CATEGORIES = [
  "ORDER",
  "PAYMENT",
  "PAYOUT",
  "CONFIG",
  "SHIPMENT",
  "RETURN",
  "USER",
  "SECURITY",
] as const;

export type AdminAuditCategory = (typeof ADMIN_AUDIT_CATEGORIES)[number];

export const ADMIN_AUDIT_ACTIONS = [
  "ORDER_STATUS_UPDATE",
  "ORDER_PAYMENT_STATUS_UPDATE",
  "PAYMENT_REVIEW_RESOLVED",
  "SHIPMENT_CREATE",
  "SHIPMENT_STATUS_UPDATE",
  "SHIPMENT_DELETE",
  "MOCK_PAYMENT_COMPLETE",
  "STRIPE_PAYMENT_WEBHOOK",
  "PAYPAL_PAYMENT_COMPLETE",
  "PAYPAL_PAYMENT_WEBHOOK",
  "PAYOUT_APPROVE",
  "PAYOUT_REJECT",
  "SYSTEM_CONFIG_UPSERT",
  "USER_DISABLE",
  "USER_ENABLE",
  "USER_DELETE",
  "USER_GROUP_CHANGE",
  "ADMIN_LOGIN",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export const ADMIN_AUDIT_RESOURCE_TYPES = [
  "Order",
  "Shipment",
  "PaymentIntent",
  "PayoutRequest",
  "SystemConfig",
  "UserProfile",
] as const;

export type AdminAuditResourceType =
  (typeof ADMIN_AUDIT_RESOURCE_TYPES)[number];

export type AdminAuditLogItem = {
  id: string;
  occurredAt: string;
  actorType: string;
  actorId: string;
  actorEmail?: string | null;
  action: string;
  category: string;
  resourceType: string;
  resourceId: string;
  orderId?: string | null;
  orderNumber?: string | null;
  summary: string;
  before?: string | null;
  after?: string | null;
  metadata?: string | null;
};

/** Prefer email for display; fall back to user ID. */
export function formatAuditActor(item: {
  actorEmail?: string | null;
  actorId?: string | null;
}): string {
  const email = item.actorEmail?.trim();
  if (email) return email;
  return item.actorId?.trim() || "—";
}

/**
 * Hide resourceId in the list when it duplicates orderId (Order).
 */
export function shouldShowAuditResourceId(item: {
  resourceType?: string | null;
  resourceId?: string | null;
  orderId?: string | null;
}): boolean {
  const resourceId = item.resourceId?.trim();
  if (!resourceId) return false;
  const resourceType = item.resourceType?.trim();
  if (
    resourceType === "Order" &&
    item.orderId?.trim() &&
    item.orderId.trim() === resourceId
  ) {
    return false;
  }
  return true;
}

/** Prefer ORD-… orderNumber over internal UUID for list display. */
export function formatAuditOrderRef(item: {
  orderNumber?: string | null;
  orderId?: string | null;
  summary?: string | null;
  metadata?: string | null;
}): string | null {
  const direct = item.orderNumber?.trim();
  if (direct) return direct;

  if (item.metadata?.trim()) {
    try {
      const parsed = JSON.parse(item.metadata) as { orderNumber?: unknown };
      if (typeof parsed.orderNumber === "string" && parsed.orderNumber.trim()) {
        return parsed.orderNumber.trim();
      }
    } catch {
      // ignore
    }
  }

  const fromSummary = item.summary?.match(/\border\s+(ORD-\S+)/i);
  if (fromSummary?.[1]) return fromSummary[1];

  const orderId = item.orderId?.trim();
  return orderId || null;
}

export function prettyJson(raw: string | null | undefined): string {
  if (!raw?.trim() || raw.trim() === "null") return "—";
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed == null) return "—";
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}
