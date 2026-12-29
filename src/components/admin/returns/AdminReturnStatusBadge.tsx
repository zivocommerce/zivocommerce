"use client";

import { useTranslations } from "next-intl";
import { getAdminReturnStatusVariant } from "@/lib/admin/returnAdminLabels";

type AdminReturnStatusBadgeProps = {
  status: string;
};

const STATUS_KEYS = [
  "PENDING",
  "APPROVED",
  "AWAITING_RETURN",
  "RETURN_RECEIVED",
  "EXCHANGE_PROCESSING",
  "EXCHANGE_SHIPPED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;

export default function AdminReturnStatusBadge({
  status,
}: AdminReturnStatusBadgeProps) {
  const t = useTranslations("admin");
  const variant = getAdminReturnStatusVariant(status);
  const label = STATUS_KEYS.includes(status as (typeof STATUS_KEYS)[number])
    ? t(`returns.statusLabels.${status}` as "returns.statusLabels.PENDING")
    : status;

  return (
    <span
      className={`admin-return-status-badge admin-return-status-badge--${variant}`}
    >
      {label}
    </span>
  );
}
