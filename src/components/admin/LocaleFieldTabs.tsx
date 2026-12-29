"use client";

import { Box, ButtonBase, Typography } from "@mui/material";
import type { LanguageOption } from "@/i18n/locales";

/** Compact label for inline field tabs (not full language names). */
export function localeTabLabel(code: string): string {
  switch (code) {
    case "en":
      return "EN";
    case "zh":
      return "简";
    case "ja":
      return "日";
    case "ko":
      return "韩";
    default:
      return code.toUpperCase().slice(0, 2);
  }
}

type LocaleFieldTabsProps = {
  languages: LanguageOption[];
  value: string;
  onChange: (lang: string) => void;
  /** When false for a lang, show empty-state marker (hollow dot). */
  filledByLang?: Record<string, boolean>;
};

/**
 * Compact per-field language switcher. Each consumer keeps its own active lang.
 * Filled = solid status dot; empty = hollow ring (clearer than gray text alone).
 */
export default function LocaleFieldTabs({
  languages,
  value,
  onChange,
  filledByLang,
}: LocaleFieldTabsProps) {
  if (languages.length <= 1) return null;

  return (
    <Box
      role="tablist"
      aria-label="Language"
      sx={{
        display: "inline-flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 0.25,
      }}
    >
      {languages.map((lang) => {
        const selected = value === lang.code;
        const filled = filledByLang?.[lang.code] ?? true;
        return (
          <ButtonBase
            key={lang.code}
            role="tab"
            aria-selected={selected}
            aria-label={`${lang.name}${filled ? "" : " (empty)"}`}
            onClick={() => onChange(lang.code)}
            title={filled ? lang.name : `${lang.name} · empty`}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.5,
              px: 0.75,
              py: 0.35,
              minWidth: 28,
              borderRadius: 0.75,
              border: "1px solid",
              borderColor: selected
                ? "primary.main"
                : filled
                  ? "divider"
                  : "transparent",
              borderStyle: selected || filled ? "solid" : "dashed",
              bgcolor: selected ? "primary.main" : "transparent",
              color: selected
                ? "primary.contrastText"
                : filled
                  ? "text.primary"
                  : "text.secondary",
              "&:hover": {
                bgcolor: selected ? "primary.dark" : "action.hover",
                borderColor: selected
                  ? "primary.dark"
                  : filled
                    ? "text.disabled"
                    : "divider",
              },
            }}
          >
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                flexShrink: 0,
                boxSizing: "border-box",
                bgcolor: selected
                  ? "primary.contrastText"
                  : filled
                    ? "success.main"
                    : "transparent",
                border: "1.5px solid",
                borderColor: selected
                  ? "primary.contrastText"
                  : filled
                    ? "success.main"
                    : "text.disabled",
                opacity: selected ? 0.95 : 1,
              }}
            />
            <Typography
              component="span"
              variant="caption"
              sx={{
                fontWeight: selected || filled ? 700 : 500,
                fontSize: 11,
                letterSpacing: 0.02,
                lineHeight: 1.4,
              }}
            >
              {localeTabLabel(lang.code)}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
