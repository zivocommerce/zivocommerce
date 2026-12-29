import enSeo from "@/i18n/seo/en.json";
import zhSeo from "@/i18n/seo/zh.json";
import jaSeo from "@/i18n/seo/ja.json";
import koSeo from "@/i18n/seo/ko.json";
import { getInstalledLocaleDefinitions } from "@/i18n/localeRegistry";

export const SEO_CONFIG_KEYS = {
  pages: "seo.pages",
} as const;

/** Storefront page keys that use list/template SEO (not entity SEO). */
export const SEO_PAGE_KEYS = [
  "home",
  "products",
  "categories",
  "brands",
  "tags",
  "blog",
  "search",
  "cart",
  "checkout",
  "orders",
  "profile",
  "wishlist",
  "login",
  "notfound",
] as const;

export type SeoPageKey = (typeof SEO_PAGE_KEYS)[number];

export const SEO_LANGS = ["en", "zh", "ja", "ko"] as const;
export type SeoLang = (typeof SEO_LANGS)[number];

export type SeoPageEntry = {
  title: string;
  description: string;
};

/** locale route segment → SEO language code (derived from installed registry). */
export const LOCALE_TO_SEO_LANG: Record<string, SeoLang> = Object.fromEntries(
  getInstalledLocaleDefinitions().map((d) => [d.url, d.lang as SeoLang]),
);

export type SeoPageOverrides = Partial<
  Record<SeoPageKey, Partial<Record<SeoLang, Partial<SeoPageEntry>>>>
>;

const BUILTIN_BY_LANG: Record<SeoLang, Record<string, SeoPageEntry>> = {
  en: enSeo,
  zh: zhSeo,
  ja: jaSeo,
  ko: koSeo,
};

export function isSeoPageKey(value: string): value is SeoPageKey {
  return (SEO_PAGE_KEYS as readonly string[]).includes(value);
}

export function isSeoLang(value: string): value is SeoLang {
  return (SEO_LANGS as readonly string[]).includes(value);
}

export function getBuiltinSeoEntry(
  pageKey: string,
  lang: SeoLang,
): SeoPageEntry {
  const data = BUILTIN_BY_LANG[lang] ?? BUILTIN_BY_LANG.en;
  const entry = data[pageKey] ?? data.home;
  return {
    title: entry?.title ?? "",
    description: entry?.description ?? "",
  };
}

export function getBuiltinSeoPages(
  lang: SeoLang,
): Record<SeoPageKey, SeoPageEntry> {
  const result = {} as Record<SeoPageKey, SeoPageEntry>;
  for (const key of SEO_PAGE_KEYS) {
    result[key] = getBuiltinSeoEntry(key, lang);
  }
  return result;
}

export function parseSeoPageOverrides(
  value: string | null | undefined,
): SeoPageOverrides {
  if (!value?.trim()) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const overrides: SeoPageOverrides = {};
    for (const [pageKey, byLang] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (!isSeoPageKey(pageKey)) continue;
      if (!byLang || typeof byLang !== "object" || Array.isArray(byLang)) {
        continue;
      }

      const langMap: Partial<Record<SeoLang, Partial<SeoPageEntry>>> = {};
      for (const [lang, entry] of Object.entries(
        byLang as Record<string, unknown>,
      )) {
        if (!isSeoLang(lang)) continue;
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          continue;
        }
        const title =
          typeof (entry as { title?: unknown }).title === "string"
            ? (entry as { title: string }).title.trim()
            : "";
        const description =
          typeof (entry as { description?: unknown }).description === "string"
            ? (entry as { description: string }).description.trim()
            : "";
        if (!title && !description) continue;
        langMap[lang] = {
          ...(title ? { title } : {}),
          ...(description ? { description } : {}),
        };
      }

      if (Object.keys(langMap).length > 0) {
        overrides[pageKey] = langMap;
      }
    }
    return overrides;
  } catch {
    return {};
  }
}

/** Persist only non-empty fields; omit pages/langs with nothing set. */
export function serializeSeoPageOverrides(overrides: SeoPageOverrides): string {
  const payload: Record<string, Record<string, SeoPageEntry>> = {};

  for (const pageKey of SEO_PAGE_KEYS) {
    const byLang = overrides[pageKey];
    if (!byLang) continue;

    const langPayload: Record<string, SeoPageEntry> = {};
    for (const lang of SEO_LANGS) {
      const entry = byLang[lang];
      if (!entry) continue;
      const title = entry.title?.trim() ?? "";
      const description = entry.description?.trim() ?? "";
      if (!title && !description) continue;
      langPayload[lang] = { title, description };
    }

    if (Object.keys(langPayload).length > 0) {
      payload[pageKey] = langPayload;
    }
  }

  return JSON.stringify(payload);
}

export function resolveSeoPageEntry(
  pageKey: string,
  lang: SeoLang,
  overrides: SeoPageOverrides,
): SeoPageEntry {
  const builtin = getBuiltinSeoEntry(pageKey, lang);
  const key = isSeoPageKey(pageKey) ? pageKey : "home";
  // Prefer this language's saved SEO, then this language's built-in copy.
  // An English override should not replace another language's titles.
  const override = overrides[key]?.[lang];

  return {
    title: override?.title?.trim() || builtin.title,
    description: override?.description?.trim() || builtin.description,
  };
}
