"use client";

import { useTranslations } from "next-intl";
import { isDigitalFulfillment } from "@/config/fulfillment";
import { parseJsonField } from "@/i18n/locales";

export function orderContainsDigitalItems(
  items: Array<{ productSnapshot?: unknown }>,
): boolean {
  return items.some((item) => {
    const snap = parseJsonField<Record<string, unknown>>(item.productSnapshot);
    return isDigitalFulfillment(snap?.fulfillmentType);
  });
}

export function resolveDigitalDeliveryEmail(
  shippingAddress: { email?: string | null } | null | undefined,
): string {
  return String(shippingAddress?.email || "").trim();
}

export default function OrderDigitalEmail({ email }: { email: string }) {
  const t = useTranslations("bill");
  if (!email) return null;
  return (
    <div>
      {t("purchases.fileHandoffMail")}: {email}
    </div>
  );
}
