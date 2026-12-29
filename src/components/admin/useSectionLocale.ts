"use client";

import { useEffect, useMemo, useState } from "react";
import type { LanguageOption } from "@/i18n/locales";
import { getPrimaryContentLanguage } from "@/i18n/locales";

function pickLocale(languages: LanguageOption[], preferred: string): string {
  const primary = getPrimaryContentLanguage();
  return (
    languages.find((l) => l.code === preferred)?.code ??
    languages.find((l) => l.code === primary)?.code ??
    languages[0]?.code ??
    primary
  );
}

/**
 * Independent active language for a form section (detail, specs, variants…).
 * Does not sync with other sections. Clamps when `languages` shrinks.
 */
export function useSectionLocale(
  languages: LanguageOption[],
  defaultLang: string = getPrimaryContentLanguage(),
): [string, (lang: string) => void] {
  const [activeLang, setActiveLang] = useState(() =>
    pickLocale(languages, defaultLang),
  );

  useEffect(() => {
    if (!languages.some((l) => l.code === activeLang)) {
      setActiveLang(pickLocale(languages, defaultLang));
    }
  }, [languages, activeLang, defaultLang]);

  const resolved = languages.some((l) => l.code === activeLang)
    ? activeLang
    : pickLocale(languages, defaultLang);

  return [resolved, setActiveLang];
}

/** Build filledByLang map from string values (trim empty = unfilled). */
export function filledMapFromStrings(
  languages: LanguageOption[],
  values: Record<string, string | undefined> | undefined,
  opts?: { stripHtml?: boolean },
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const lang of languages) {
    const raw = values?.[lang.code];
    if (!raw?.trim()) {
      map[lang.code] = false;
      continue;
    }
    if (opts?.stripHtml) {
      const text = raw
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .trim();
      map[lang.code] = Boolean(text);
    } else {
      map[lang.code] = true;
    }
  }
  return map;
}

function specRecordFromUnknown(
  parsed: unknown,
): Record<string, string> | undefined {
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    out[k] = v == null ? "" : String(v);
  }
  return out;
}

/** Parse one locale's spec value from the admin form or the API. */
export function parseSpecLangValue(
  raw: unknown,
): Record<string, string> | undefined {
  if (raw == null) return undefined;
  if (typeof raw === "string") {
    if (!raw.trim()) return undefined;
    try {
      return specRecordFromUnknown(JSON.parse(raw));
    } catch {
      return undefined;
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return specRecordFromUnknown(raw);
  }
  return undefined;
}

/** Admin form locale values are JSON strings; the API returns objects. */
export function filledMapFromSpecJson(
  languages: LanguageOption[],
  specifications: Record<string, unknown> | undefined,
): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const lang of languages) {
    const parsed = parseSpecLangValue(specifications?.[lang.code]);
    map[lang.code] = parsed ? isKeyValueFilled(parsed) : false;
  }
  return map;
}

export function useFilledByLang(
  languages: LanguageOption[],
  values: Record<string, string | undefined> | undefined,
): Record<string, boolean> {
  return useMemo(
    () => filledMapFromStrings(languages, values),
    [languages, values],
  );
}

function realKeyValueEntries(
  value: Record<string, string> | undefined | null,
): Record<string, string> {
  if (!value) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith("__empty_")) continue;
    out[k] = v;
  }
  return out;
}

/** True when this locale already has real (non-placeholder) attribute rows. */
export function hasRealKeyValueRows(
  value: Record<string, string> | undefined | null,
): boolean {
  return Object.keys(realKeyValueEntries(value)).length > 0;
}

/** True when at least one attribute value is non-empty (keys alone do not count). */
export function isKeyValueFilled(
  value: Record<string, string> | undefined | null,
): boolean {
  return Object.values(realKeyValueEntries(value)).some((v) =>
    Boolean(v?.trim()),
  );
}

export type KeyValueReference = {
  lang: string;
  pairs: Array<{ key: string; value: string }>;
};

/** Prefer the primary storefront language, then the first locale that has rows. */
export function findKeyValueReference(
  languages: LanguageOption[],
  byLang: Record<string, Record<string, string> | undefined>,
  activeLang: string,
): KeyValueReference | null {
  const primary = getPrimaryContentLanguage();
  const codes = [
    primary,
    ...languages.map((l) => l.code).filter((c) => c !== primary),
  ];
  const seen = new Set<string>();
  for (const code of codes) {
    if (code === activeLang || seen.has(code)) continue;
    seen.add(code);
    const entries = realKeyValueEntries(byLang[code]);
    const pairs = Object.entries(entries).map(([key, value]) => ({
      key,
      value,
    }));
    if (pairs.length === 0) continue;
    return { lang: code, pairs };
  }
  return null;
}

/**
 * If this locale has no rows yet, show N blank key/value inputs (same count as a
 * reference locale). Does not copy reference keys into the fields.
 */
export function scaffoldKeyValueDisplay(
  current: Record<string, string> | undefined,
  emptyRowCount: number,
): Record<string, string> {
  if (current) {
    const hasReal = Object.keys(realKeyValueEntries(current)).length > 0;
    const hasEmptySlots = Object.keys(current).some((k) =>
      k.startsWith("__empty_"),
    );
    if (hasReal || hasEmptySlots) return current;
  }

  const count = Math.max(1, emptyRowCount);
  const scaffold: Record<string, string> = {};
  for (let i = 0; i < count; i++) scaffold[`__empty_${i}`] = "";
  return scaffold;
}

/** Format reference pairs for a short admin hint line. */
export function formatKeyValueReferenceHint(
  reference: KeyValueReference,
): string {
  return reference.pairs
    .map(({ key, value }) => {
      const k = key.trim() || "—";
      const v = value.trim();
      return v ? `${k}=${v}` : k;
    })
    .join(" · ");
}
