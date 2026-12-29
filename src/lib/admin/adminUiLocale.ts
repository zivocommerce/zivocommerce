import { siteConfig } from "@/config/site.config";
import { getInstalledLocales } from "@/i18n/localeRegistry";

export const ADMIN_LANG_COOKIE = "admin_lang";

export type AdminUiLang = "en" | "zh";

export const ADMIN_UI_LANGS: AdminUiLang[] = ["en", "zh"];

/** Fallback when no cookie and browser language is not Chinese. */
export const DEFAULT_ADMIN_UI_LANG: AdminUiLang = "en";

export function isAdminUiLang(value: unknown): value is AdminUiLang {
  return value === "en" || value === "zh";
}

export function isChineseAdminUiLang(lang: AdminUiLang): boolean {
  return lang === "zh";
}

export function parseAdminUiLang(
  value: string | undefined | null,
): AdminUiLang {
  if (value === "zh-TW") return "zh";
  return isAdminUiLang(value) ? value : DEFAULT_ADMIN_UI_LANG;
}

export function adminUiLangToContentLang(lang: AdminUiLang): AdminUiLang {
  return lang;
}

export function adminUiLangToOrderStatusLang(lang: AdminUiLang): AdminUiLang {
  return lang;
}

function normalizeLanguageTag(tag: string): string {
  return tag.toLowerCase().replace(/_/g, "-").trim();
}

/** Any Chinese language tag (simplified, traditional, or bare zh). */
export function isChineseLanguageTag(tag: string): boolean {
  const normalized = normalizeLanguageTag(tag);
  if (!normalized) return false;
  return (
    normalized === "zh" ||
    normalized.startsWith("zh-") ||
    normalized.startsWith("zh;")
  );
}

/**
 * Infer admin UI language from the browser's preferred language.
 */
export function resolveAdminUiLangFromAcceptLanguage(
  acceptLanguage: string | null | undefined,
): AdminUiLang {
  if (!acceptLanguage?.trim()) return DEFAULT_ADMIN_UI_LANG;

  const [primary] = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag, qPart] = part.trim().split(";");
      const q = qPart?.startsWith("q=") ? parseFloat(qPart.slice(2)) : 1;
      return { tag: tag.trim(), q: Number.isFinite(q) ? q : 1 };
    })
    .filter((item) => item.tag)
    .sort((a, b) => b.q - a.q);

  if (!primary) return DEFAULT_ADMIN_UI_LANG;
  if (isChineseLanguageTag(primary.tag)) return "zh";
  return DEFAULT_ADMIN_UI_LANG;
}

/**
 * Cookie preference wins. With no cookie, use the browser's preferred language.
 */
export function resolveAdminUiLang(
  cookieValue: string | undefined | null,
  acceptLanguage?: string | null,
): AdminUiLang {
  if (cookieValue === "zh-TW") return "zh";
  if (isAdminUiLang(cookieValue)) return cookieValue;
  return resolveAdminUiLangFromAcceptLanguage(acceptLanguage);
}

/**
 * Storefront URL locale for links that leave the admin.
 */
export function adminUiLangToStorefrontLocale(lang: AdminUiLang): string {
  const installed = new Set(getInstalledLocales());
  const locale = lang === "zh" ? "cn" : "en";
  return installed.has(locale) ? locale : siteConfig.defaultLocale;
}

/** BCP 47 tag for Intl date/number formatting. */
export function adminUiLangToBcp47(lang: AdminUiLang): string {
  if (lang === "zh") return "zh-CN";
  return "en-US";
}

export function getAdminUiLangFromDocumentCookie(): AdminUiLang {
  if (typeof document === "undefined") return DEFAULT_ADMIN_UI_LANG;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${ADMIN_LANG_COOKIE}=`));
  if (match) return parseAdminUiLang(match.split("=")[1]);
  return resolveAdminUiLangFromAcceptLanguage(
    typeof navigator !== "undefined" ? navigator.language : null,
  );
}

/** Persist preference for 1 year; available to server via cookies(). */
export function setAdminUiLangCookie(lang: AdminUiLang): void {
  const maxAge = 60 * 60 * 24 * 365;
  document.cookie = `${ADMIN_LANG_COOKIE}=${lang}; path=/; max-age=${maxAge}; SameSite=Lax`;
}
