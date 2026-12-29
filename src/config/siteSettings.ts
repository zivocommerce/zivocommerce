import { siteConfig } from "@/config/site.config";
import { themeAssets } from "@/config/themeAssets";
import { LOCALE_MAP } from "@/i18n/locales";
import {
  DEFAULT_SITE_TIMEZONE,
  normalizeSiteTimezone,
} from "@/lib/site/siteTimezone";
import {
  normalizeThemeChoice,
  type ThemeChoice,
} from "@/lib/theme/themePresets";

export const SITE_CONFIG_KEYS = {
  name: "site.name",
  url: "site.url",
  tagline: "site.tagline",
  names: "site.names",
  logoUrl: "site.logoUrl",
  logoWhiteUrl: "site.logoWhiteUrl",
  faviconUrl: "site.faviconUrl",
  companyName: "site.companyName",
  companyAddress: "site.companyAddress",
  companyPhone: "site.companyPhone",
  companyEmail: "site.companyEmail",
  /** "true" shows company details in the footer; hide again after review. */
  companyInfoVisible: "site.companyInfoVisible",
  /** IANA timezone for admin clocks / analytics day cuts and storefront timestamps */
  timezone: "site.timezone",
  /** Published storefront theme JSON (`ThemeChoice`). Empty keeps the stylesheet default. */
  theme: "site.theme",
  /** "true" shows the storefront theme studio to signed-in admins. */
  themeStudio: "site.themeStudio",
  emailFromName: "email.fromName",
  emailFromAddress: "email.fromAddress",
  smtpHost: "email.smtpHost",
  smtpPort: "email.smtpPort",
  smtpUsername: "email.smtpUsername",
  smtpPassword: "email.smtpPassword",
  cacheVersion: "cache_version",
} as const;

/** Keys safe to load on the public storefront (excludes SMTP secrets). */
export const PUBLIC_SITE_CONFIG_KEYS = [
  SITE_CONFIG_KEYS.name,
  SITE_CONFIG_KEYS.url,
  SITE_CONFIG_KEYS.tagline,
  SITE_CONFIG_KEYS.names,
  SITE_CONFIG_KEYS.logoUrl,
  SITE_CONFIG_KEYS.logoWhiteUrl,
  SITE_CONFIG_KEYS.faviconUrl,
  SITE_CONFIG_KEYS.companyName,
  SITE_CONFIG_KEYS.companyAddress,
  SITE_CONFIG_KEYS.companyPhone,
  SITE_CONFIG_KEYS.companyEmail,
  SITE_CONFIG_KEYS.companyInfoVisible,
  SITE_CONFIG_KEYS.timezone,
  SITE_CONFIG_KEYS.theme,
  SITE_CONFIG_KEYS.themeStudio,
  SITE_CONFIG_KEYS.cacheVersion,
] as const;

export type SmtpSettings = {
  host: string;
  port: string;
  username: string;
  /** True when a password is stored in SystemConfig (never expose the value). */
  passwordConfigured: boolean;
};

export function mergeSmtpSettingsFromConfig(
  values: Partial<Record<string, string | null | undefined>>,
): SmtpSettings {
  const password = values[SITE_CONFIG_KEYS.smtpPassword]?.trim();
  return {
    host: values[SITE_CONFIG_KEYS.smtpHost]?.trim() || "",
    port: values[SITE_CONFIG_KEYS.smtpPort]?.trim() || "465",
    username: values[SITE_CONFIG_KEYS.smtpUsername]?.trim() || "",
    passwordConfigured: Boolean(password),
  };
}

export const DEFAULT_SITE_ASSETS = {
  logoUrl: themeAssets.brandLogo,
  logoWhiteUrl: themeAssets.brandLogoWhite,
  faviconUrl: themeAssets.favicon,
} as const;

export type SiteLocalizedNames = Partial<
  Record<(typeof LOCALE_MAP)[keyof typeof LOCALE_MAP], string>
>;

export type SiteSettings = {
  name: string;
  url: string;
  tagline: string;
  /** False when `tagline` is the built-in default rather than a saved value. */
  hasCustomTagline: boolean;
  names: SiteLocalizedNames;
  logoUrl: string;
  logoWhiteUrl: string;
  faviconUrl: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  /** When true, the footer shows the company lines above. */
  companyInfoVisible: boolean;
  /** IANA store timezone for admin clocks + analytics day cuts and storefront timestamps */
  timezone: string;
  /** Published storefront theme. Null keeps the stylesheet default. */
  theme: ThemeChoice | null;
  /** When true, signed-in admins see the storefront theme studio. */
  themeStudio: boolean;
  emailFromName: string;
  emailFromAddress: string;
  cacheVersion: string;
};

export function getDefaultSiteSettings(): SiteSettings {
  return {
    name: siteConfig.name,
    url: siteConfig.url.replace(/\/$/, ""),
    tagline: "",
    hasCustomTagline: false,
    names: {},
    logoUrl: DEFAULT_SITE_ASSETS.logoUrl,
    logoWhiteUrl: DEFAULT_SITE_ASSETS.logoWhiteUrl,
    faviconUrl: DEFAULT_SITE_ASSETS.faviconUrl,
    companyName: "",
    companyAddress: "",
    companyPhone: "",
    companyEmail: "",
    companyInfoVisible: false,
    timezone: DEFAULT_SITE_TIMEZONE,
    theme: null,
    themeStudio: false,
    emailFromName: "",
    emailFromAddress: "",
    cacheVersion: "1",
  };
}

export function parseSiteLocalizedNames(
  value: string | null | undefined,
): SiteLocalizedNames {
  if (!value?.trim()) return {};
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    const names: SiteLocalizedNames = {};
    for (const [lang, name] of Object.entries(parsed)) {
      if (typeof name === "string" && name.trim()) {
        names[lang as keyof SiteLocalizedNames] = name.trim();
      }
    }
    return names;
  } catch {
    return {};
  }
}

function parseStoredTheme(
  value: string | null | undefined,
): ThemeChoice | null {
  if (!value?.trim()) return null;
  try {
    return normalizeThemeChoice(JSON.parse(value));
  } catch {
    return null;
  }
}

function parseThemeStudioEnabled(value: string | null | undefined): boolean {
  return value?.trim() === "true";
}

export function serializeSiteLocalizedNames(names: SiteLocalizedNames): string {
  const payload: Record<string, string> = {};
  for (const [lang, name] of Object.entries(names)) {
    if (name?.trim()) payload[lang] = name.trim();
  }
  return JSON.stringify(payload);
}

/**
 * Admin form values. Missing SystemConfig keys stay empty so built-in defaults
 * are not shown as if they had been saved.
 */
export function readStoredSiteSettings(
  values: Partial<
    Record<
      (typeof SITE_CONFIG_KEYS)[keyof typeof SITE_CONFIG_KEYS],
      string | null | undefined
    >
  >,
): SiteSettings {
  const url = values[SITE_CONFIG_KEYS.url]?.trim();
  const tagline = values[SITE_CONFIG_KEYS.tagline]?.trim() || "";
  return {
    name: values[SITE_CONFIG_KEYS.name]?.trim() || "",
    url: url ? url.replace(/\/$/, "") : "",
    tagline,
    hasCustomTagline: Boolean(tagline),
    names: parseSiteLocalizedNames(values[SITE_CONFIG_KEYS.names]),
    logoUrl: values[SITE_CONFIG_KEYS.logoUrl]?.trim() || "",
    logoWhiteUrl: values[SITE_CONFIG_KEYS.logoWhiteUrl]?.trim() || "",
    faviconUrl: values[SITE_CONFIG_KEYS.faviconUrl]?.trim() || "",
    companyName: values[SITE_CONFIG_KEYS.companyName]?.trim() || "",
    companyAddress: values[SITE_CONFIG_KEYS.companyAddress]?.trim() || "",
    companyPhone: values[SITE_CONFIG_KEYS.companyPhone]?.trim() || "",
    companyEmail: values[SITE_CONFIG_KEYS.companyEmail]?.trim() || "",
    companyInfoVisible:
      values[SITE_CONFIG_KEYS.companyInfoVisible]?.trim() === "true",
    timezone: normalizeSiteTimezone(values[SITE_CONFIG_KEYS.timezone]),
    theme: parseStoredTheme(values[SITE_CONFIG_KEYS.theme]),
    themeStudio: parseThemeStudioEnabled(values[SITE_CONFIG_KEYS.themeStudio]),
    emailFromName: values[SITE_CONFIG_KEYS.emailFromName]?.trim() || "",
    emailFromAddress: values[SITE_CONFIG_KEYS.emailFromAddress]?.trim() || "",
    cacheVersion: values[SITE_CONFIG_KEYS.cacheVersion]?.trim() || "",
  };
}

export function mergeSiteSettingsFromConfig(
  values: Partial<
    Record<
      (typeof SITE_CONFIG_KEYS)[keyof typeof SITE_CONFIG_KEYS],
      string | null | undefined
    >
  >,
): SiteSettings {
  const defaults = getDefaultSiteSettings();
  const url = values[SITE_CONFIG_KEYS.url]?.trim();
  const tagline = values[SITE_CONFIG_KEYS.tagline]?.trim();

  return {
    name: values[SITE_CONFIG_KEYS.name]?.trim() || defaults.name,
    url: url ? url.replace(/\/$/, "") : defaults.url,
    tagline: tagline || defaults.tagline,
    hasCustomTagline: Boolean(tagline),
    names: parseSiteLocalizedNames(values[SITE_CONFIG_KEYS.names]),
    logoUrl: values[SITE_CONFIG_KEYS.logoUrl]?.trim() || defaults.logoUrl,
    logoWhiteUrl:
      values[SITE_CONFIG_KEYS.logoWhiteUrl]?.trim() || defaults.logoWhiteUrl,
    faviconUrl:
      values[SITE_CONFIG_KEYS.faviconUrl]?.trim() || defaults.faviconUrl,
    companyName: values[SITE_CONFIG_KEYS.companyName]?.trim() || "",
    companyAddress: values[SITE_CONFIG_KEYS.companyAddress]?.trim() || "",
    companyPhone: values[SITE_CONFIG_KEYS.companyPhone]?.trim() || "",
    companyEmail: values[SITE_CONFIG_KEYS.companyEmail]?.trim() || "",
    companyInfoVisible:
      values[SITE_CONFIG_KEYS.companyInfoVisible]?.trim() === "true",
    timezone: normalizeSiteTimezone(
      values[SITE_CONFIG_KEYS.timezone] ?? defaults.timezone,
    ),
    theme: parseStoredTheme(values[SITE_CONFIG_KEYS.theme]),
    themeStudio: parseThemeStudioEnabled(values[SITE_CONFIG_KEYS.themeStudio]),
    emailFromName:
      values[SITE_CONFIG_KEYS.emailFromName]?.trim() || defaults.emailFromName,
    emailFromAddress:
      values[SITE_CONFIG_KEYS.emailFromAddress]?.trim() ||
      defaults.emailFromAddress,
    cacheVersion:
      values[SITE_CONFIG_KEYS.cacheVersion]?.trim() || defaults.cacheVersion,
  };
}

export function getSiteDisplayName(
  settings: SiteSettings,
  locale?: string,
): string {
  if (locale) {
    const lang = LOCALE_MAP[locale];
    if (lang && settings.names[lang as keyof SiteLocalizedNames]) {
      return settings.names[lang as keyof SiteLocalizedNames]!;
    }
  }
  return settings.name;
}
