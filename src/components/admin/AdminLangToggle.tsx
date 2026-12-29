"use client";

import { FormControl, InputLabel, MenuItem, Select } from "@mui/material";
import { useTranslations } from "next-intl";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";

type AdminLangToggleProps = {
  value: string;
  onChange: (lang: string) => void;
  size?: "small" | "medium";
  className?: string;
};

/**
 * Content-language picker for admin lists.
 * Shows only storefront-enabled languages (Admin → Language settings).
 */
export default function AdminLangToggle({
  value,
  onChange,
  size = "small",
  className,
}: AdminLangToggleProps) {
  const t = useTranslations("admin");
  const languages = useEnabledLanguages();
  const label = t("common.currentLanguage");
  const selected = languages.some((lang) => lang.code === value) ? value : "";

  if (languages.length <= 1) return null;

  return (
    <FormControl size={size} sx={{ minWidth: 180 }} className={className}>
      <InputLabel>{label}</InputLabel>
      <Select
        value={selected}
        label={label}
        onChange={(event) => {
          const next = event.target.value;
          if (next) onChange(next);
        }}
      >
        {languages.map((lang) => (
          <MenuItem key={lang.code} value={lang.code}>
            {lang.flag} {lang.name}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
