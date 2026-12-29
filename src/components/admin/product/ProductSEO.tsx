"use client";

import { Box } from "@mui/material";
import { useTranslations } from "next-intl";
import type { LanguageOption } from "@/i18n/locales";
import LocalizedTextField from "@/components/admin/LocalizedTextField";

interface ProductSEOProps {
  languages: LanguageOption[];
  seoTitles: Record<string, string>;
  setSeoTitles: (titles: Record<string, string>) => void;
  seoDescriptions: Record<string, string>;
  setSeoDescriptions: (descriptions: Record<string, string>) => void;
}

export default function ProductSEO({
  languages,
  seoTitles,
  setSeoTitles,
  seoDescriptions,
  setSeoDescriptions,
}: ProductSEOProps) {
  const t = useTranslations("admin");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <LocalizedTextField
        languages={languages}
        label={t("products.seoTitle")}
        values={seoTitles}
        onChange={setSeoTitles}
      />

      <LocalizedTextField
        languages={languages}
        label={t("products.seoDescription")}
        values={seoDescriptions}
        onChange={setSeoDescriptions}
        multiline
        rows={2}
      />
    </Box>
  );
}
