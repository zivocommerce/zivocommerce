"use client";

import { MenuItem, TextField } from "@mui/material";
import { useTranslations } from "next-intl";
import { SITE_TIMEZONE_OPTIONS } from "@/lib/site/siteTimezone";

export default function AdminTimezoneSwitcher({
  value,
  savedValue,
  onChange,
  disabled,
}: {
  value: string;
  savedValue: string;
  onChange: (zone: string) => void;
  disabled: boolean;
}) {
  const t = useTranslations("admin.timezone");
  const custom = !SITE_TIMEZONE_OPTIONS.some(
    (zone) => zone.value === savedValue,
  );
  return (
    <TextField
      select
      fullWidth
      label={t("label")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
    >
      {custom && <MenuItem value={savedValue}>{savedValue}</MenuItem>}
      {SITE_TIMEZONE_OPTIONS.map((zone) => (
        <MenuItem key={zone.value} value={zone.value}>
          {t(`options.${zone.labelKey}`)}
        </MenuItem>
      ))}
    </TextField>
  );
}
