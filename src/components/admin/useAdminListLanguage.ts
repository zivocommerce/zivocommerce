"use client";

import { useEffect, useState } from "react";
import { getPrimaryContentLanguage } from "@/i18n/locales";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";

function pickListLanguage(
  languages: { code: string }[],
  preferred: string,
): string {
  return (
    languages.find((lang) => lang.code === preferred)?.code ??
    languages[0]?.code ??
    preferred
  );
}

/**
 * Content language for admin lists. Clamps to a storefront-enabled language
 * so hiding the picker cannot leave the list on a disabled language.
 */
export function useAdminListLanguage(
  extraAllowed?: string,
): [string, (lang: string) => void] {
  const languages = useEnabledLanguages();
  const primary = getPrimaryContentLanguage();
  const [currentLang, setCurrentLang] = useState(() =>
    pickListLanguage(languages, primary),
  );

  useEffect(() => {
    if (languages.length === 0) return;
    if (extraAllowed && currentLang === extraAllowed) return;
    if (!languages.some((lang) => lang.code === currentLang)) {
      setCurrentLang(pickListLanguage(languages, primary));
    }
  }, [languages, currentLang, extraAllowed, primary]);

  const resolved =
    extraAllowed && currentLang === extraAllowed
      ? currentLang
      : languages.some((lang) => lang.code === currentLang)
        ? currentLang
        : pickListLanguage(languages, primary);

  return [resolved, setCurrentLang];
}
