"use client";

import CircularProgress from "@mui/material/CircularProgress";
import { useTranslations } from "next-intl";

type AdminLoadingVariant = "page" | "section" | "inline";

const SIZE: Record<AdminLoadingVariant, number> = {
  page: 36,
  section: 28,
  inline: 22,
};

export default function AdminLoading({
  variant = "page",
}: {
  variant?: AdminLoadingVariant;
}) {
  const t = useTranslations("admin");

  return (
    <div
      className={`admin-loading admin-loading--${variant}`}
      role="status"
      aria-live="polite"
      aria-label={t("common.loading")}
    >
      <CircularProgress size={SIZE[variant]} thickness={3.6} />
    </div>
  );
}
