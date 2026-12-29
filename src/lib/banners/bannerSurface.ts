import {
  BANNER_POSITION_CTA,
  BANNER_POSITION_PAGE_HERO,
} from "@/lib/banners/positions";

export const DEFAULT_PAGE_HERO_COLOR = "#e4dcd0";
export const DEFAULT_CTA_COLOR = "#e4dcd0";

export function defaultBannerColor(
  position: string | null | undefined,
): string {
  if (position === BANNER_POSITION_CTA) return DEFAULT_CTA_COLOR;
  if (position === BANNER_POSITION_PAGE_HERO) return DEFAULT_PAGE_HERO_COLOR;
  return "";
}

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Inner-page hero and footer band may use a solid color instead of a photo. */
export function bannerSupportsSolidColor(
  position: string | null | undefined,
): boolean {
  return (
    position === BANNER_POSITION_PAGE_HERO || position === BANNER_POSITION_CTA
  );
}

/** Normalize `#rgb` / `#rrggbb` to lowercase `#rrggbb`. */
export function normalizeBannerColor(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim() ?? "";
  if (!HEX_COLOR.test(trimmed)) return null;
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Light text on photos and dark fills; dark text on light fills. */
export function bannerTextTone(
  backgroundColor: string | null | undefined,
  hasImage: boolean,
): "light" | "dark" {
  if (hasImage) return "light";
  const color = normalizeBannerColor(backgroundColor);
  if (!color) return "dark";
  const r = Number.parseInt(color.slice(1, 3), 16);
  const g = Number.parseInt(color.slice(3, 5), 16);
  const b = Number.parseInt(color.slice(5, 7), 16);
  const luminance =
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b);
  return luminance < 0.45 ? "light" : "dark";
}

export function bannerHasSurface(input: {
  imageKey?: string | null;
  backgroundColor?: string | null;
}): boolean {
  return Boolean(
    input.imageKey?.trim() || normalizeBannerColor(input.backgroundColor),
  );
}
