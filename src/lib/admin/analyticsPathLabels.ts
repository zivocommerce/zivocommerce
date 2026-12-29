import { getAnalyticsLocales } from "@/i18n/localeRegistry";

export type PathCategoryTone =
  | "home"
  | "browse"
  | "content"
  | "commerce"
  | "search"
  | "account"
  | "neutral";

export type PathCategoryLabelKey =
  | "home"
  | "browseProducts"
  | "browseBlog"
  | "viewBlogCategory"
  | "viewPost"
  | "viewCart"
  | "startCheckout"
  | "viewWishlist"
  | "searchProducts"
  | "browseCategories"
  | "browseBrands"
  | "browseTags"
  | "accountLogin"
  | "profile"
  | "viewOrders"
  | "support"
  | "admin"
  | "genericPage";

export type PathCategory = {
  labelKey: PathCategoryLabelKey;
  tone: PathCategoryTone;
};

export const PATH_CATEGORY_STYLES: Record<
  PathCategoryTone,
  { bgcolor: string; color: string; border: string }
> = {
  home: { bgcolor: "#e3f2fd", color: "#1565c0", border: "#90caf9" },
  browse: { bgcolor: "#e0f2f1", color: "#00695c", border: "#80cbc4" },
  content: { bgcolor: "#ede7f6", color: "#512da8", border: "#b39ddb" },
  commerce: { bgcolor: "#fff8e1", color: "#f57f17", border: "#ffe082" },
  search: { bgcolor: "#e8eaf6", color: "#3949ab", border: "#9fa8da" },
  account: { bgcolor: "#eceff1", color: "#455a64", border: "#cfd8dc" },
  neutral: { bgcolor: "#f5f5f5", color: "#616161", border: "#e0e0e0" },
};

const LOCALE_PREFIX = /^\/([a-z]{2})(?:-[A-Z]{2})?(?=\/|$)/i;

/** Storefront URL locales used in analytics dimension values. */
export const STOREFRONT_ANALYTICS_LOCALES = getAnalyticsLocales();

export type StorefrontAnalyticsLocale = string;

export const STOREFRONT_ANALYTICS_LOCALE_SET = new Set<string>(
  STOREFRONT_ANALYTICS_LOCALES,
);

export type LocalePrefixedDimension = {
  locale: string;
  rest: string;
};

export type BlogDimensionParts = {
  kind: "list" | "post" | "category";
  locale: string;
  slug?: string;
};

function normalizePath(path?: string | null): string {
  if (!path?.trim()) return "";
  const trimmed = path.trim();
  const withoutLocale = trimmed.replace(LOCALE_PREFIX, "") || "/";
  if (withoutLocale.length > 1 && withoutLocale.endsWith("/")) {
    return withoutLocale.slice(0, -1);
  }
  return withoutLocale;
}

/** Locale segment from a storefront path (`/jp/post/...` → `jp`). */
export function extractStorefrontLocaleFromPath(
  path?: string | null,
): string | undefined {
  if (!path?.trim()) return undefined;
  const match = path.trim().match(LOCALE_PREFIX);
  const locale = match?.[1]?.toLowerCase();
  return locale && STOREFRONT_ANALYTICS_LOCALE_SET.has(locale)
    ? locale
    : undefined;
}

/** Path locale first, then optional event.locale hint. */
export function resolveStorefrontAnalyticsLocale(
  path?: string | null,
  localeHint?: string | null,
): string | undefined {
  const fromPath = extractStorefrontLocaleFromPath(path);
  if (fromPath) return fromPath;
  const hint = localeHint?.trim().toLowerCase();
  return hint && STOREFRONT_ANALYTICS_LOCALE_SET.has(hint) ? hint : undefined;
}

/** Prefix a raw dimension value: `jp` + `slug` → `jp:slug`. */
export function withAnalyticsLocale(locale: string, rawValue: string): string {
  return `${locale}:${rawValue}`;
}

/**
 * Parse `locale:rest` dimension values.
 * OVERALL locale rows are bare codes (`jp`) — use isStorefrontAnalyticsLocale.
 */
export function parseLocalePrefixedDimension(
  value: string | null | undefined,
): LocalePrefixedDimension | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const colon = trimmed.indexOf(":");
  if (colon <= 0) return null;
  const locale = trimmed.slice(0, colon);
  const rest = trimmed.slice(colon + 1);
  if (!STOREFRONT_ANALYTICS_LOCALE_SET.has(locale) || !rest) return null;
  return { locale, rest };
}

export function isStorefrontAnalyticsLocale(
  value: string | null | undefined,
): value is StorefrontAnalyticsLocale {
  return Boolean(value && STOREFRONT_ANALYTICS_LOCALE_SET.has(value));
}

/**
 * Parse BLOG dimensionValue: `jp:post:slug` / `cn:category:foo` / `en:__list__`
 */
export function parseBlogDimensionValue(
  value: string | null | undefined,
): BlogDimensionParts | null {
  const parsed = parseLocalePrefixedDimension(value);
  if (!parsed) return null;

  if (parsed.rest === "__list__") {
    return { kind: "list", locale: parsed.locale };
  }

  for (const kind of ["post", "category"] as const) {
    const prefix = `${kind}:`;
    if (!parsed.rest.startsWith(prefix)) continue;
    const slug = parsed.rest.slice(prefix.length);
    if (!slug) return null;
    return { kind, locale: parsed.locale, slug };
  }

  return null;
}

/** Whether path is blog-related (list / category / post). */
export function isBlogViewPath(path?: string | null): boolean {
  const normalized = normalizePath(path);
  if (!normalized) return false;
  return (
    normalized === "/blog" ||
    /^\/blog\/[^/]+/.test(normalized) ||
    /^\/post\/[^/]+/.test(normalized)
  );
}

/**
 * Blog raw dimension (no locale): `post:slug` / `category:slug` / `__list__`.
 * Aggregation prefixes with storefront locale → `jp:post:slug`.
 */
export function getBlogDimensionRaw(path?: string | null): string | undefined {
  const normalized = normalizePath(path);
  if (!normalized) return undefined;

  const postMatch = normalized.match(/^\/post\/([^/]+)/);
  if (postMatch?.[1]) return `post:${postMatch[1]}`;

  const categoryMatch = normalized.match(/^\/blog\/([^/]+)/);
  if (categoryMatch?.[1]) return `category:${categoryMatch[1]}`;

  if (normalized === "/blog") return "__list__";
  return undefined;
}

/**
 * Blog dimension value with locale: `jp:post:slug`, `en:category:news`, `cn:__list__`.
 * Locale from path (`/jp/...`), or optional hint (event.locale).
 */
export function getBlogDimensionValue(
  path?: string | null,
  localeHint?: string | null,
): string | undefined {
  const locale = resolveStorefrontAnalyticsLocale(path, localeHint);
  const raw = getBlogDimensionRaw(path);
  if (!locale || !raw) return undefined;
  return withAnalyticsLocale(locale, raw);
}

/** Product detail slug from storefront path (`/product/{slug}`). */
export function getProductSlugFromPath(
  path?: string | null,
): string | undefined {
  const normalized = normalizePath(path);
  const match = normalized.match(/^\/product\/([^/]+)/);
  return match?.[1] || undefined;
}

/**
 * PRODUCT dimension: detail slug, or `__list__` for `/products`.
 * Prefer event.productSlug when present.
 */
export function getProductDimensionValue(
  path?: string | null,
): string | undefined {
  const normalized = normalizePath(path);
  if (normalized === "/products") return "__list__";
  return getProductSlugFromPath(path);
}

/** BRAND dimension: `__list__` for `/brands`, else brand slug. */
export function getBrandDimensionValue(
  path?: string | null,
): string | undefined {
  const normalized = normalizePath(path);
  if (normalized === "/brands") return "__list__";
  const match = normalized.match(/^\/brands\/([^/]+)/);
  return match?.[1] || undefined;
}

/** TAG dimension: tag slug from `/tags/{slug}`. */
export function getTagDimensionValue(path?: string | null): string | undefined {
  const normalized = normalizePath(path);
  if (normalized === "/tags") return "__list__";
  const match = normalized.match(/^\/tags\/([^/]+)/);
  return match?.[1] || undefined;
}

/** CATEGORY dimension: `__list__` for `/categories`, else `/category/{slug}`. */
export function getCategoryDimensionValue(
  path?: string | null,
): string | undefined {
  const normalized = normalizePath(path);
  if (normalized === "/categories") return "__list__";
  const match = normalized.match(/^\/category\/([^/]+)/);
  return match?.[1] || undefined;
}

/** SEARCH dimension value from `/search/{query}` path. */
export function getSearchDimensionValue(
  path?: string | null,
): string | undefined {
  const normalized = normalizePath(path);
  const match = normalized.match(/^\/search\/([^/]+)/);
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]).trim().slice(0, 100) || undefined;
  } catch {
    return match[1].trim().slice(0, 100) || undefined;
  }
}

/** Classify storefront URL path for analytics UI (label via admin i18n). */
export function classifyVisitorPath(path?: string | null): PathCategory {
  const normalized = normalizePath(path);

  if (!normalized || normalized === "/") {
    return { labelKey: "home", tone: "home" };
  }

  if (normalized === "/products" || /^\/product\/[^/]+/.test(normalized)) {
    return { labelKey: "browseProducts", tone: "browse" };
  }

  if (normalized === "/blog") {
    return { labelKey: "browseBlog", tone: "content" };
  }
  if (/^\/blog\/[^/]+/.test(normalized)) {
    return { labelKey: "viewBlogCategory", tone: "content" };
  }
  if (/^\/post\/[^/]+/.test(normalized)) {
    return { labelKey: "viewPost", tone: "content" };
  }

  if (normalized === "/cart") {
    return { labelKey: "viewCart", tone: "commerce" };
  }
  if (normalized === "/checkout") {
    return { labelKey: "startCheckout", tone: "commerce" };
  }
  if (normalized === "/wishlist") {
    return { labelKey: "viewWishlist", tone: "commerce" };
  }

  if (/^\/search\/[^/]+/.test(normalized)) {
    return { labelKey: "searchProducts", tone: "search" };
  }

  if (normalized === "/categories" || /^\/category\/[^/]+/.test(normalized)) {
    return { labelKey: "browseCategories", tone: "browse" };
  }

  if (normalized === "/brands" || /^\/brands\/[^/]+/.test(normalized)) {
    return { labelKey: "browseBrands", tone: "browse" };
  }
  if (normalized === "/tags" || /^\/tags\/[^/]+/.test(normalized)) {
    return { labelKey: "browseTags", tone: "browse" };
  }

  if (normalized === "/login" || normalized === "/logout") {
    return { labelKey: "accountLogin", tone: "account" };
  }
  if (normalized.startsWith("/profile")) {
    return { labelKey: "profile", tone: "account" };
  }
  if (normalized.startsWith("/orders")) {
    return { labelKey: "viewOrders", tone: "account" };
  }
  if (normalized.startsWith("/support")) {
    return { labelKey: "support", tone: "account" };
  }

  if (normalized.startsWith("/admin")) {
    return { labelKey: "admin", tone: "neutral" };
  }

  return { labelKey: "genericPage", tone: "neutral" };
}

export function getPathCategoryStyle(category: PathCategory) {
  return PATH_CATEGORY_STYLES[category.tone];
}
