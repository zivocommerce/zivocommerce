"use client";

import {
  getReturnStatusColor,
  getReturnStatusLabel,
} from "@/config/returnStatus";
import { localeToLang } from "@/i18n/locales";

type ReturnStatusBadgeProps = {
  status: string;
  locale: string;
};

export default function ReturnStatusBadge({
  status,
  locale,
}: ReturnStatusBadgeProps) {
  const lang = localeToLang(locale);
  const label = getReturnStatusLabel(status, lang);
  const color = getReturnStatusColor(status);

  return (
    <span
      className="zivo-purchase-phase-chipmark"
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}
