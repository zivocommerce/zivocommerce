import { promotionLinks } from "@/lib/data/storefrontPromotions";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { siteConfig } from "@/config/site.config";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import {
  localeToLang,
  parseLocalizedJson,
  resolveLocalizedText,
} from "@/i18n/locales";
import { bannerMatchesLocale } from "@/lib/banners/bannerLocale";
import {
  BANNER_POSITION_BLOCK,
  BANNER_POSITION_HOME,
} from "@/lib/banners/positions";
import { resolveBannerUrl } from "@/utils/bannerLink";
import { catalogDataApi } from "@/lib/catalog/gen3DataApi";
import { listBlogCategories } from "@/lib/data/content";
import {
  parseHeaderMenu,
  resolveStorefrontNav,
  type ResolvedNavItem,
} from "@/lib/navigation/headerMenu";

export type CarouselSlide = {
  src: string;
  alt: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  buttonText?: string;
  buttonLink?: string;
};

type HomeBannerRow = {
  startDate?: string | null;
  endDate?: string | null;
  locale?: string | null;
  sortOrder?: number | null;
  eyebrow?: unknown;
  title?: unknown;
  subtitle?: unknown;
  buttonText?: unknown;
  imageKey?: string | null;
  backgroundColor?: string | null;
  updatedAt?: string | null;
  url?: string | null;
};

async function listBannersAtPosition(
  position: string,
): Promise<HomeBannerRow[]> {
  if (
    !process.env.AMPLIFY_BACKEND_URL ||
    !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  )
    return [];
  const banners: HomeBannerRow[] = [];
  const pageSize = 100;
  while (true) {
    const query = new URLSearchParams({
      position: `eq.${position}`,
      isActive: "eq.true",
      order: "sortOrder.asc,id.asc",
      offset: String(banners.length),
      limit: String(pageSize),
    });
    const result = await catalogDataApi("storefront_banners", { query });
    if (!result.ok)
      throw new Error(`Banner read failed (HTTP ${result.status})`);
    const page: HomeBannerRow[] = await result.json();
    banners.push(...page);
    if (page.length < pageSize) return banners;
  }
}

export type NavSubmenuItem = {
  path: string;
  label: string;
};

export type BlogNavSubmenu = {
  items: NavSubmenuItem[];
  hasMore: boolean;
};

export function capNavSubmenu<T>(
  items: T[],
  limit: number,
): { items: T[]; hasMore: boolean } {
  return {
    items: items.slice(0, limit),
    hasMore: items.length > limit,
  };
}

function isBannerActive(
  banner: { startDate?: string | null; endDate?: string | null },
  now = Date.now(),
): boolean {
  if (banner.startDate && new Date(banner.startDate).getTime() > now) {
    return false;
  }
  if (banner.endDate && new Date(banner.endDate).getTime() < now) {
    return false;
  }
  return true;
}

export async function getHomeBanners(locale: string): Promise<CarouselSlide[]> {
  const lang = localeToLang(locale);

  try {
    const items = await listBannersAtPosition(BANNER_POSITION_HOME);

    return items
      .filter(
        (banner) =>
          isBannerActive(banner) &&
          bannerMatchesLocale(banner.locale, locale, lang),
      )
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((banner): CarouselSlide => {
        const eyebrow = resolveLocalizedText(
          parseLocalizedJson(banner.eyebrow),
          lang,
        );
        const title = resolveLocalizedText(
          parseLocalizedJson(banner.title),
          lang,
        );
        const subtitle = resolveLocalizedText(
          parseLocalizedJson(banner.subtitle),
          lang,
        );
        const buttonText = resolveLocalizedText(
          parseLocalizedJson(banner.buttonText),
          lang,
        );

        return {
          src: banner.imageKey
            ? getCachedCdnImageUrl(banner.imageKey, title || "Banner", {
                updatedAt: banner.updatedAt,
              })
            : "",
          alt: title || "Banner",
          eyebrow: eyebrow || "",
          title: title || "",
          subtitle: subtitle || "",
          buttonText: buttonText || undefined,
          buttonLink: resolveBannerUrl(banner.url, locale),
        };
      })
      .filter((slide) => Boolean(slide.src));
  } catch (err) {
    rethrowStorefrontCacheSignal(err);
    console.error("getHomeBanners error:", err);
    return [];
  }
}

export type HomeBlock = {
  imageUrl: string;
  backgroundColor: string;
  alt: string;
  title: string;
  description: string;
  buttonText: string;
  /** Site path (`/blog`) or absolute http(s) URL. Empty when the block has no link. */
  href: string;
};

function blockHref(url: string | null | undefined): string {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function toHomeBlock(banner: HomeBannerRow, lang: string): HomeBlock {
  const title = resolveLocalizedText(parseLocalizedJson(banner.title), lang);
  const description = resolveLocalizedText(
    parseLocalizedJson(banner.subtitle),
    lang,
  );
  const buttonText = resolveLocalizedText(
    parseLocalizedJson(banner.buttonText),
    lang,
  );
  const imageKey = banner.imageKey?.trim() ?? "";
  return {
    imageUrl: imageKey
      ? getCachedCdnImageUrl(imageKey, title || "Block", {
          updatedAt: banner.updatedAt,
        })
      : "",
    backgroundColor: banner.backgroundColor?.trim() ?? "",
    alt: title || "",
    title: title || "",
    description: description || "",
    buttonText: buttonText || "",
    href: blockHref(banner.url),
  };
}

async function listActiveBannersAtPosition(
  locale: string,
  position: string,
): Promise<HomeBlock[]> {
  const lang = localeToLang(locale);
  try {
    const banners = await listBannersAtPosition(position);
    return banners
      .filter(
        (banner) =>
          isBannerActive(banner) &&
          bannerMatchesLocale(banner.locale, locale, lang),
      )
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((banner) => toHomeBlock(banner, lang))
      .filter((block) => Boolean(block.imageUrl || block.backgroundColor));
  } catch (err) {
    rethrowStorefrontCacheSignal(err);
    console.error(`listActiveBannersAtPosition(${position}) error:`, err);
    return [];
  }
}

/** Active homepage blocks for this locale, lowest sort order first. */
export async function getHomeBlocks(locale: string): Promise<HomeBlock[]> {
  return listActiveBannersAtPosition(locale, BANNER_POSITION_BLOCK);
}

/** First active banner for a single storefront slot, such as the page hero or footer band. */
export async function getPlacementBanner(
  locale: string,
  position: string,
): Promise<HomeBlock | null> {
  const [first] = await listActiveBannersAtPosition(locale, position);
  return first ?? null;
}

export async function getBlogNavSubmenu(
  locale: string,
): Promise<BlogNavSubmenu> {
  const lang = localeToLang(locale);

  try {
    if (
      !process.env.AMPLIFY_BACKEND_URL ||
      !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    )
      return { items: [], hasMore: false };
    const categories = await listBlogCategories();

    const roots = categories
      .filter((cat) => !cat.parentId)
      .sort(
        (a: { sortOrder?: number | null }, b: { sortOrder?: number | null }) =>
          (b.sortOrder ?? 0) - (a.sortOrder ?? 0),
      )
      .map((cat: { slug: string; name: unknown }) => ({
        path: `/blog/${cat.slug}`,
        label:
          resolveLocalizedText(parseLocalizedJson(cat.name), lang) || cat.slug,
      }));
    return capNavSubmenu(roots, siteConfig.pagination.blogNavSubmenu);
  } catch (err) {
    rethrowStorefrontCacheSignal(err);
    console.error("getBlogNavSubmenu error:", err);
    return { items: [], hasMore: false };
  }
}

/** Saved header for this locale, or null when that language has no usable menu. */
export async function getStorefrontHeaderMenu(
  locale: string,
): Promise<ResolvedNavItem[] | null> {
  const language = localeToLang(locale);
  try {
    if (
      !process.env.AMPLIFY_BACKEND_URL ||
      !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    )
      return null;
    const query = new URLSearchParams({
      select: "items",
      language: `eq.${language}`,
      limit: "1",
    });
    const result = await catalogDataApi("storefront_menus", { query });
    if (!result.ok) throw new Error(`Menu read failed (HTTP ${result.status})`);
    const [row] = (await result.json()) as Array<{ items: unknown }>;
    const items = parseHeaderMenu(row?.items);
    if (!items || items.length === 0) return null;
    const needsOffers = items.some(
      (node) =>
        node.link.type === "promotion" ||
        node.children.some((child) => child.link.type === "promotion"),
    );
    const links = needsOffers
      ? await promotionLinks().catch((error) => {
          rethrowStorefrontCacheSignal(error);
          console.error("Promotion links unavailable", error);
          return undefined;
        })
      : undefined;
    const nav = resolveStorefrontNav(
      items,
      (imageKey) => {
        const url = getCachedCdnImageUrl(imageKey, "Menu", {
          size: { width: 112, height: 80 },
        });
        return url.startsWith("data:") ? null : url;
      },
      links,
    );
    return nav.length > 0 ? nav : null;
  } catch (err) {
    rethrowStorefrontCacheSignal(err);
    console.error("getStorefrontHeaderMenu error:", err);
    return null;
  }
}
