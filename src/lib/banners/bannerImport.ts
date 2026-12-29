import { normalizeBannerLocale } from "@/lib/banners/bannerLocale";
import {
  BANNER_POSITION_HOME,
  isLayoutBannerPosition,
} from "@/lib/banners/positions";
import type { OfficialPackId } from "@/utils/validateOfficialPack";

export type OfficialBannerData = {
  slug?: string;
  eyebrow?: Record<string, string>;
  title?: Record<string, string>;
  subtitle?: Record<string, string>;
  buttonText?: Record<string, string>;
  image?: string;
  backgroundColor?: string;
  url?: string;
  position?: string;
  /** Content-language code (e.g. `en`). Required — one row per language. */
  locale?: string;
  sortOrder?: number;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
};

/** Dedup key for official import: `slug:locale`. */
export function getBannerImportDedupKey(banner: OfficialBannerData): string {
  const slug = banner.slug?.trim();
  const locale = normalizeBannerLocale(banner.locale);
  if (slug && locale) return `${slug}:${locale}`;
  return "";
}

/** Storage basename: `slug--locale.ext` (callers append a content hash). */
export function buildOfficialBannerImageFileName(
  slug: string,
  imageName: string,
  locale: string,
): string {
  const ext = imageName.split(".").pop()?.toLowerCase() || "jpg";
  return `${slug.trim()}--${normalizeBannerLocale(locale)}.${ext}`;
}

const CONTENT_HASH_SUFFIX = /-[a-f0-9]{8}$/i;

/** Parse basename (no extension) from an uploaded official banner path. */
export function parseOfficialBannerImageBase(fileBase: string): {
  slug: string;
  locale: string;
  dedupKey: string;
} {
  const withoutHash = fileBase.replace(CONTENT_HASH_SUFFIX, "");
  const match = withoutHash.match(/^(.*)--([A-Za-z]{2}(?:-[A-Za-z]{2})?)$/);
  if (match) {
    const slug = match[1];
    const locale = normalizeBannerLocale(match[2]);
    return {
      slug,
      locale,
      dedupKey: `${slug}:${locale}`,
    };
  }
  return {
    slug: withoutHash,
    locale: "",
    dedupKey: "",
  };
}

export function existingBannerDedupKey(
  item: {
    slug?: string | null;
    imageKey?: string | null;
    locale?: string | null;
    title?: unknown;
  } | null,
): string {
  if (!item) return "";

  const storedSlug = item.slug?.trim();
  const storedLocale = normalizeBannerLocale(item.locale);
  if (storedSlug && storedLocale) return `${storedSlug}:${storedLocale}`;

  const imageKey = item.imageKey ?? "";
  const fileBase = imageKey
    .split("/")
    .pop()
    ?.replace(/\.[^.]+$/, "");
  if (fileBase) {
    const parsed = parseOfficialBannerImageBase(fileBase);
    if (parsed.locale) return parsed.dedupKey;
  }

  return "";
}

export type OfficialBannerPositionError =
  | "wrongCarouselPosition"
  | "wrongLayoutPosition";

/** Pack-specific position check for official banner imports. */
export function officialBannerPositionError(
  pack: OfficialPackId,
  position: string | undefined,
): OfficialBannerPositionError | null {
  if (pack === "carousel" && position && position !== BANNER_POSITION_HOME) {
    return "wrongCarouselPosition";
  }
  if (pack === "layout") {
    return isLayoutBannerPosition(position) ? null : "wrongLayoutPosition";
  }
  return null;
}

/** Position written for an official banner row after pack checks pass. */
export function officialBannerImportPosition(
  pack: OfficialPackId,
  position: string | undefined,
): string {
  if (pack === "layout") return position ?? "";
  return BANNER_POSITION_HOME;
}

/** Drop empty string values from a localized map; return undefined if empty. */
export function compactLocalizedMap(
  value?: Record<string, string> | null,
): Record<string, string> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const entries = Object.entries(value).filter(
    ([, text]) => typeof text === "string" && text.trim().length > 0,
  );
  if (entries.length === 0) return undefined;
  return Object.fromEntries(entries);
}
