"use client";

import { useMemo } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslations } from "next-intl";
import KeyValueInput from "../../product/KeyValueInput";
import type { LanguageOption } from "@/i18n/locales";
import LocaleFieldTabs, {
  localeTabLabel,
} from "@/components/admin/LocaleFieldTabs";
import {
  filledMapFromSpecJson,
  findKeyValueReference,
  formatKeyValueReferenceHint,
  hasRealKeyValueRows,
  parseSpecLangValue,
  scaffoldKeyValueDisplay,
  useSectionLocale,
} from "@/components/admin/useSectionLocale";

interface ProductSpecificationsProps {
  languages: LanguageOption[];
  specifications: Record<string, unknown>;
  setSpecifications: (specifications: Record<string, string>) => void;
}

export default function ProductSpecifications({
  languages,
  specifications,
  setSpecifications,
}: ProductSpecificationsProps) {
  const t = useTranslations("admin");
  const [activeLang, setActiveLang] = useSectionLocale(languages);
  const filledByLang = useMemo(
    () => filledMapFromSpecJson(languages, specifications),
    [languages, specifications],
  );

  const specsByLang = useMemo(() => {
    const map: Record<string, Record<string, string> | undefined> = {};
    for (const lang of languages) {
      map[lang.code] = parseSpecLangValue(specifications[lang.code]);
    }
    return map;
  }, [languages, specifications]);

  const reference = useMemo(
    () => findKeyValueReference(languages, specsByLang, activeLang),
    [languages, specsByLang, activeLang],
  );

  const showTranslateHint =
    Boolean(reference) && !hasRealKeyValueRows(specsByLang[activeLang]);

  const displayValue = useMemo(
    () =>
      scaffoldKeyValueDisplay(
        specsByLang[activeLang],
        reference?.pairs.length ?? 1,
      ),
    [specsByLang, activeLang, reference],
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {showTranslateHint && reference ? (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
            px: 1,
            py: 0.75,
            borderRadius: 1,
            bgcolor: "action.hover",
          }}
        >
          {t("products.keyValueTranslateHint", {
            count: reference.pairs.length,
            lang: localeTabLabel(reference.lang),
            sample: formatKeyValueReferenceHint(reference),
          })}
        </Typography>
      ) : null}
      <KeyValueInput
        label={
          languages.length > 1
            ? t("products.specLabel", {
                lang: localeTabLabel(activeLang),
              })
            : t("products.specLabelPlain")
        }
        labelEnd={
          <LocaleFieldTabs
            languages={languages}
            value={activeLang}
            onChange={setActiveLang}
            filledByLang={filledByLang}
          />
        }
        value={displayValue}
        onChange={(value) => {
          const next: Record<string, string> = {};
          for (const [key, raw] of Object.entries(specifications)) {
            next[key] =
              typeof raw === "string" ? raw : JSON.stringify(raw ?? {});
          }
          next[activeLang] = JSON.stringify(value);
          setSpecifications(next);
        }}
      />
    </Box>
  );
}
