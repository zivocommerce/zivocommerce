"use client";

import { useMemo } from "react";
import { useEnabledLocales } from "@/components/EnabledLocalesProvider";
import { buildEnabledImportLanguageSet } from "@/lib/i18n/enabledImportLanguages";

/** URL locales and content languages the official import may write. */
export function useAllowedImportLanguages(): Set<string> {
  const enabledLocales = useEnabledLocales();
  return useMemo(
    () => buildEnabledImportLanguageSet(enabledLocales),
    [enabledLocales],
  );
}
