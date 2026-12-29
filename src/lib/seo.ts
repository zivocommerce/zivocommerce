import type { Metadata } from "next";
import { siteConfig } from "@/config/site.config";
import { getSiteDisplayName, type SiteSettings } from "@/config/siteSettings";
import {
  LOCALE_TO_SEO_LANG,
  resolveSeoPageEntry,
  type SeoPageEntry,
} from "@/config/seoPages";
import { LOCALE_MAP } from "@/i18n/locales";
import { localizedPath } from "@/i18n/localizedPath";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { getSeoPageOverrides } from "@/lib/seo/getSeoPageOverrides";
import { fetchStorefrontEnabledLocales } from "@/lib/i18n/fetchStorefrontEnabledLocales";

export type SEOData = SeoPageEntry;

export function getSiteHost(siteUrl: string): string {
  try {
    const normalized = siteUrl.startsWith("http")
      ? siteUrl
      : `https://${siteUrl}`;
    return new URL(normalized).hostname;
  } catch {
    return siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  }
}

export function interpolateSeoText(
  template: string,
  settings: SiteSettings,
  locale: string,
): string {
  const siteName = getSiteDisplayName(settings, locale);
  const siteHost = getSiteHost(settings.url);

  return template
    .replace(/\{siteName\}/g, siteName)
    .replace(/\{siteHost\}/g, siteHost)
    .replace(/\{siteUrl\}/g, settings.url)
    .replace(/\{tagline\}/g, settings.tagline);
}

export async function getSEO(
  locale: string,
  pageKey: string,
): Promise<SEOData> {
  const [settings, overrides] = await Promise.all([
    getSiteSettings(),
    getSeoPageOverrides(),
  ]);
  const lang =
    LOCALE_TO_SEO_LANG[locale] ??
    LOCALE_TO_SEO_LANG[siteConfig.defaultLocale] ??
    "en";
  const raw = resolveSeoPageEntry(pageKey, lang, overrides);

  return {
    title: interpolateSeoText(raw.title, settings, locale),
    description: interpolateSeoText(raw.description, settings, locale),
  };
}

function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.replace(/\/$/, "");
}

/** Path after locale segment, no leading slash. Empty string for home. */
export async function buildPageUrl(
  locale: string,
  path = "",
  siteUrl?: string,
): Promise<string> {
  const base = normalizeSiteUrl(siteUrl ?? (await getSiteSettings()).url);
  const normalized = path.replace(/^\/+/, "").replace(/\/+$/, "");
  const pathname = localizedPath(locale, normalized ? `/${normalized}` : "/");
  return `${base}${pathname}`;
}

export async function buildAlternates(
  locale: string,
  path = "",
): Promise<NonNullable<Metadata["alternates"]>> {
  const settings = await getSiteSettings();
  const siteUrl = normalizeSiteUrl(settings.url);
  const languages: Record<string, string> = {};

  const enabledLocales = await fetchStorefrontEnabledLocales();
  for (const loc of enabledLocales) {
    const hreflang = LOCALE_MAP[loc] ?? loc;
    languages[hreflang] = await buildPageUrl(loc, path, siteUrl);
  }

  languages["x-default"] = await buildPageUrl(
    siteConfig.defaultLocale,
    path,
    siteUrl,
  );

  return {
    canonical: await buildPageUrl(locale, path, siteUrl),
    languages,
  };
}

/** Keep one site-name suffix; catalog SEO titles already include it. */
export function absoluteDocumentTitle(title: string, siteName: string): string {
  const trimmed = title.trim();
  const name = siteName.trim();
  if (!trimmed) return name;
  if (!name) return trimmed;
  if (trimmed === name) return trimmed;
  const suffix = ` | ${name}`;
  if (trimmed.endsWith(suffix)) return trimmed;
  return `${trimmed}${suffix}`;
}

export async function withAlternates(
  locale: string,
  path: string,
  metadata: Metadata,
): Promise<Metadata> {
  const alternates = await buildAlternates(locale, path);
  const canonical = alternates.canonical as string;

  return {
    ...metadata,
    alternates,
    openGraph: metadata.openGraph
      ? { ...metadata.openGraph, url: canonical }
      : { url: canonical },
  };
}

/** Detail pages pass a plain title; emit an absolute document title once. */
export async function entityMetadata(
  locale: string,
  path: string,
  metadata: Omit<Metadata, "title"> & { title: string },
): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = absoluteDocumentTitle(
    metadata.title,
    getSiteDisplayName(settings, locale),
  );
  const openGraphTitle =
    typeof metadata.openGraph?.title === "string"
      ? absoluteDocumentTitle(
          metadata.openGraph.title,
          getSiteDisplayName(settings, locale),
        )
      : title;

  return await withAlternates(locale, path, {
    ...metadata,
    title: { absolute: title },
    openGraph: metadata.openGraph
      ? { ...metadata.openGraph, title: openGraphTitle }
      : { title },
  });
}

function pageKeyToPath(pageKey: string): string {
  return pageKey === "home" ? "" : pageKey;
}

export async function seoMetadata(
  locale: string,
  pageKey: string,
  path?: string,
): Promise<Metadata> {
  const seo = await getSEO(locale, pageKey);
  // absolute: avoid root layout title.template appending "| {siteName}"
  return await withAlternates(locale, path ?? pageKeyToPath(pageKey), {
    title: { absolute: seo.title },
    description: seo.description,
  });
}
