/** SystemConfig keys for standalone email module (keep in sync with amplify shared). */
export const EMAIL_MODULE_CONFIG_KEYS = {
  imapEnabled: "email.imap.enabled",
  imapHost: "email.imap.host",
  imapPort: "email.imap.port",
  orderStatusEnabled: "email.orderStatus.enabled",
  orderStatusStatuses: "email.orderStatus.statuses",
} as const;

/** Default checked statuses in Email settings (others remain available but off). */
export const DEFAULT_ORDER_EMAIL_STATUSES = ["PROCESSING", "SHIPPED"] as const;

/** All statuses that can trigger order emails in the admin UI. */
export const ORDER_EMAIL_STATUS_OPTIONS = [
  "PROCESSING",
  "SHIPPED",
  "PARTIALLY_SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderEmailStatus = (typeof ORDER_EMAIL_STATUS_OPTIONS)[number];

export function parseOrderEmailStatuses(
  value: string | null | undefined,
): string[] {
  if (!value?.trim()) return [...DEFAULT_ORDER_EMAIL_STATUSES];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_ORDER_EMAIL_STATUSES];
    return parsed.filter((item): item is string =>
      ORDER_EMAIL_STATUS_OPTIONS.includes(item),
    );
  } catch {
    return [...DEFAULT_ORDER_EMAIL_STATUSES];
  }
}

export function parseEmailFlag(
  value: string | null | undefined,
  defaultValue = false,
): boolean {
  if (value == null || value === "") return defaultValue;
  return value === "true" || value === "1";
}

export const SMTP_EMAIL_ADDRESS =
  /^[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+$/;

export function orderMailIssue(settings: {
  smtpHost: string;
  smtpPort: string;
  smtpUsername: string;
  emailFromAddress: string;
  passwordConfigured: boolean;
  statuses: readonly string[];
}) {
  const port = settings.smtpPort.trim() || "465";
  if (
    !settings.smtpHost.trim() ||
    !settings.smtpUsername.trim() ||
    !settings.passwordConfigured ||
    !/^\d+$/.test(port) ||
    Number(port) < 1 ||
    Number(port) > 65535
  )
    return "smtpIncomplete";
  if (
    !SMTP_EMAIL_ADDRESS.test(
      settings.emailFromAddress.trim() || settings.smtpUsername.trim(),
    )
  )
    return "senderRequired";
  if (
    !ORDER_EMAIL_STATUS_OPTIONS.some((status) =>
      settings.statuses.includes(status),
    )
  )
    return "statusRequired";
  return null;
}
