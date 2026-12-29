import { promotionLinks } from "@/lib/data/storefrontPromotions";
import { siteConfig } from "@/config/site.config";
import { langToLocale, LOCALE_MAP } from "@/i18n/locales";
import { localizedPath } from "@/i18n/localizedPath";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { fetchEnabledLocales } from "@/lib/i18n/fetchEnabledLocales";
import { catalogDataApi } from "@/lib/catalog/gen3DataApi";

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority?: number;
  alternates?: {
    languages: Record<string, string>;
  };
};

type SitemapRow = { slug: string; language?: string; updatedAt?: string };

async function listSitemapRows(
  resource: Parameters<typeof catalogDataApi>[0],
  fields: string,
  filters: Record<string, string>,
): Promise<SitemapRow[]> {
  const rows: SitemapRow[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const query = new URLSearchParams({
      ...filters,
      select: fields,
      order: fields.includes("language") ? "slug.asc,language.asc" : "slug.asc",
      limit: String(size),
      offset: String(offset),
    });
    const response = await catalogDataApi(resource, { query });
    if (!response.ok)
      throw new Error(
        `Sitemap ${resource} read failed (HTTP ${response.status})`,
      );
    const page: SitemapRow[] = await response.json();
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

function buildLocalizedUrl(siteUrl: string, locale: string, path: string) {
  const pathname = localizedPath(locale, path ? `/${path}` : "/");
  return `${siteUrl}${pathname}`;
}

function buildSitemapLanguages(
  siteUrl: string,
  path: string,
  locales: readonly string[],
): Record<string, string> {
  const languages: Record<string, string> = {};

  for (const locale of locales) {
    const hreflang = LOCALE_MAP[locale] ?? locale;
    languages[hreflang] = buildLocalizedUrl(siteUrl, locale, path);
  }

  languages["x-default"] = buildLocalizedUrl(
    siteUrl,
    locales.includes(siteConfig.defaultLocale)
      ? siteConfig.defaultLocale
      : (locales[0] ?? siteConfig.defaultLocale),
    path,
  );

  return languages;
}

function addLocalizedUrls(
  entries: SitemapEntry[],
  siteUrl: string,
  path: string,
  locales: readonly string[],
  options?: Omit<SitemapEntry, "url" | "alternates">,
) {
  const languages = buildSitemapLanguages(siteUrl, path, locales);

  for (const locale of locales) {
    entries.push({
      url: buildLocalizedUrl(siteUrl, locale, path),
      alternates: { languages },
      ...options,
    });
  }
}

export async function getSitemapEntries(): Promise<SitemapEntry[]> {
  const settings = await getSiteSettings();
  const siteUrl = settings.url.replace(/\/$/, "");
  const entries: SitemapEntry[] = [];
  const locales = await fetchEnabledLocales();

  const staticPaths = ["", "products", "brands", "blog", "categories", "tags"];

  for (const path of staticPaths) {
    addLocalizedUrls(entries, siteUrl, path, locales, {
      changeFrequency: path === "" ? "daily" : "weekly",
      priority: path === "" ? 1.0 : 0.8,
    });
  }

  if (
    !process.env.AMPLIFY_BACKEND_URL ||
    !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  )
    return entries;

  const sources = [
    {
      resource: "catalog_products",
      prefix: "product",
      priority: 0.9,
      dated: true,
    },
    {
      resource: "catalog_categories",
      prefix: "category",
      priority: 0.7,
      dated: false,
    },
    {
      resource: "catalog_brands",
      prefix: "brands",
      priority: 0.7,
      dated: false,
    },
    {
      resource: "blog_categories",
      prefix: "blog",
      priority: 0.6,
      dated: false,
    },
    { resource: "catalog_tags", prefix: "tags", priority: 0.6, dated: false },
  ] as const;
  await Promise.all([
    promotionLinks()
      .then((links) => {
        for (const slug of links.values())
          addLocalizedUrls(entries, siteUrl, "promotions/" + slug, locales, {
            changeFrequency: "daily",
            priority: 0.8,
          });
      })
      .catch((error) => console.error("Sitemap promotion read failed", error)),
    ...sources.map(async ({ resource, prefix, priority, dated }) => {
      try {
        const rows = await listSitemapRows(
          resource,
          dated ? "slug,updatedAt:updated_at" : "slug",
          { [dated ? "is_published" : "is_active"]: "eq.true" },
        );
        for (const row of rows) {
          addLocalizedUrls(entries, siteUrl, `${prefix}/${row.slug}`, locales, {
            ...(row.updatedAt ? { lastModified: new Date(row.updatedAt) } : {}),
            changeFrequency: "weekly",
            priority,
          });
        }
      } catch (error) {
        console.error("Sitemap catalog read failed:", error);
      }
    }),
    (async () => {
      try {
        const rows = await listSitemapRows(
          "blog_posts",
          "slug,language,updatedAt:updated_at",
          {
            is_published: "eq.true",
          },
        );
        const pages = new Map<string, SitemapRow[]>();
        for (const row of rows) {
          if (!row.language || !locales.includes(langToLocale(row.language)))
            continue;
          const group = pages.get(row.slug) ?? [];
          group.push(row);
          pages.set(row.slug, group);
        }
        for (const [slug, group] of pages) {
          const path = `post/${slug}`;
          const pageLocales = group.map((row) => langToLocale(row.language!));
          const languages = buildSitemapLanguages(siteUrl, path, pageLocales);
          for (const row of group) {
            entries.push({
              url: buildLocalizedUrl(
                siteUrl,
                langToLocale(row.language!),
                path,
              ),
              alternates: { languages },
              ...(row.updatedAt
                ? { lastModified: new Date(row.updatedAt) }
                : {}),
              changeFrequency: "monthly",
              priority: 0.7,
            });
          }
        }
      } catch (error) {
        console.error("Sitemap content read failed:", error);
      }
    })(),
  ]);

  return entries.sort((a, b) => a.url.localeCompare(b.url));
}
