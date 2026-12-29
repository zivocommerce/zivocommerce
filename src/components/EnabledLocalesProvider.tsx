"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getDefaultEnabledLocales } from "@/config/storefrontLocales";
import { LANGUAGES, type LanguageOption } from "@/i18n/locales";
import { publishEnabledContentLanguages } from "@/lib/i18n/enabledContentLanguages";

type EnabledLocalesContextValue = {
  locales: string[];
  setEnabledLocales: (locales: string[]) => void;
};

const EnabledLocalesContext = createContext<EnabledLocalesContextValue>({
  locales: getDefaultEnabledLocales(),
  setEnabledLocales: () => {},
});

export function EnabledLocalesProvider({
  children,
  locales: initialLocales,
}: {
  children: React.ReactNode;
  locales: string[];
}) {
  const [locales, setLocales] = useState(initialLocales);
  publishEnabledContentLanguages(locales);

  // Keep in sync when layout RSC refreshes (e.g. after router.refresh()).
  useEffect(() => {
    setLocales((prev) =>
      prev.length === initialLocales.length &&
      prev.every((locale, index) => locale === initialLocales[index])
        ? prev
        : initialLocales,
    );
  }, [initialLocales]);

  const setEnabledLocales = useCallback((next: string[]) => {
    setLocales([...next]);
  }, []);

  const value = useMemo(
    () => ({ locales, setEnabledLocales }),
    [locales, setEnabledLocales],
  );

  return (
    <EnabledLocalesContext.Provider value={value}>
      {children}
    </EnabledLocalesContext.Provider>
  );
}

export function useEnabledLocales(): string[] {
  return useContext(EnabledLocalesContext).locales;
}

/** Update client-side enabled list immediately after Admin save. */
export function useSetEnabledLocales(): (locales: string[]) => void {
  return useContext(EnabledLocalesContext).setEnabledLocales;
}

/** Storefront / Admin content language options (enabled subset of installed). */
export function useEnabledLanguages(): LanguageOption[] {
  const enabled = useEnabledLocales();
  return useMemo(() => {
    const enabledSet = new Set(enabled);
    return LANGUAGES.filter((lang) => enabledSet.has(lang.locale));
  }, [enabled]);
}
