"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Box, TextField, type TextFieldProps } from "@mui/material";
import type { LanguageOption } from "@/i18n/locales";
import { getPrimaryContentLanguage } from "@/i18n/locales";
import LocaleFieldTabs from "@/components/admin/LocaleFieldTabs";

function pickLocale(languages: LanguageOption[], preferred?: string): string {
  const primary = getPrimaryContentLanguage();
  if (preferred && languages.some((l) => l.code === preferred))
    return preferred;
  return (
    languages.find((l) => l.code === primary)?.code ??
    languages[0]?.code ??
    primary
  );
}

type LocalizedTextFieldProps = {
  languages: LanguageOption[];
  label: string;
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  /** If set, that language is required (asterisk only; the page form validates). */
  requiredLang?: string;
  /** Initial active tab (default: primary storefront language). */
  defaultLang?: string;
  /** When set, the language tab is controlled by the parent. */
  lang?: string;
  onLangChange?: (lang: string) => void;
  /** Extra controls beside the language tabs. */
  actions?: ReactNode;
  multiline?: boolean;
  rows?: number;
  fullWidth?: boolean;
  helperText?: string;
  disabled?: boolean;
  size?: TextFieldProps["size"];
};

function isFilled(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

/**
 * Text field with independent per-field language tabs.
 * Switching tabs only changes which language is shown; other langs keep their values.
 */
export default function LocalizedTextField({
  languages,
  label,
  values,
  onChange,
  requiredLang,
  defaultLang,
  lang,
  onLangChange,
  actions,
  multiline,
  rows,
  fullWidth = true,
  helperText,
  disabled,
  size,
}: LocalizedTextFieldProps) {
  const [activeLang, setActiveLang] = useState(() =>
    pickLocale(languages, defaultLang),
  );

  useEffect(() => {
    if (!languages.some((l) => l.code === activeLang)) {
      setActiveLang(pickLocale(languages, defaultLang));
    }
  }, [languages, activeLang, defaultLang]);

  const resolvedLang =
    lang && languages.some((l) => l.code === lang)
      ? lang
      : languages.some((l) => l.code === activeLang)
        ? activeLang
        : pickLocale(languages, defaultLang);

  const selectLang = (next: string) => {
    if (!lang) setActiveLang(next);
    onLangChange?.(next);
  };

  const filledByLang = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const lang of languages) {
      map[lang.code] = isFilled(values[lang.code]);
    }
    return map;
  }, [languages, values]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
        }}
      >
        <Box
          component="span"
          sx={{
            fontSize: "0.875rem",
            color: "text.secondary",
            fontWeight: 500,
          }}
        >
          {label}
          {requiredLang ? (
            <Box component="span" sx={{ color: "error.main", ml: 0.25 }}>
              *
            </Box>
          ) : null}
        </Box>
        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
          {actions}
          <LocaleFieldTabs
            languages={languages}
            value={resolvedLang}
            onChange={selectLang}
            filledByLang={filledByLang}
          />
        </Box>
      </Box>
      <TextField
        value={values[resolvedLang] || ""}
        onChange={(e) =>
          onChange({ ...values, [resolvedLang]: e.target.value })
        }
        multiline={multiline}
        rows={rows}
        fullWidth={fullWidth}
        helperText={helperText}
        disabled={disabled}
        size={size}
      />
    </Box>
  );
}
