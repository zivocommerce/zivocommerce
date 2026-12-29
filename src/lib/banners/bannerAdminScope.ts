import {
  BANNER_POSITION_HOME,
  isLayoutBannerPosition,
  LAYOUT_BANNER_POSITIONS,
  type AdminBannerPosition,
  type LayoutBannerPosition,
} from "@/lib/banners/positions";

export type BannerAdminScope = "carousel" | "layout";

export const CAROUSEL_ADMIN_PATH = "/banners";
export const LAYOUT_ADMIN_PATH = "/layout";

export function bannerAdminListPath(scope: BannerAdminScope): string {
  return scope === "layout" ? LAYOUT_ADMIN_PATH : CAROUSEL_ADMIN_PATH;
}

export function bannerAdminAddPath(
  scope: BannerAdminScope,
  position?: string,
): string {
  const base = `${bannerAdminListPath(scope)}/add`;
  if (scope === "layout" && isLayoutBannerPosition(position)) {
    return `${base}?position=${encodeURIComponent(position)}`;
  }
  return base;
}

export function bannerAdminEditPath(
  scope: BannerAdminScope,
  id: string,
): string {
  return `${bannerAdminListPath(scope)}/edit/${id}`;
}

export function bannerScopeForPosition(
  position: string | null | undefined,
): BannerAdminScope | null {
  if (position === BANNER_POSITION_HOME) return "carousel";
  if (isLayoutBannerPosition(position)) return "layout";
  return null;
}

export function positionsForScope(
  scope: BannerAdminScope,
): readonly AdminBannerPosition[] {
  return scope === "layout" ? LAYOUT_BANNER_POSITIONS : [BANNER_POSITION_HOME];
}

export function defaultPositionForScope(
  scope: BannerAdminScope,
  requested?: string | null,
): AdminBannerPosition {
  if (scope === "carousel") return BANNER_POSITION_HOME;
  if (isLayoutBannerPosition(requested)) return requested;
  return LAYOUT_BANNER_POSITIONS[0];
}

export function isPositionInScope(
  scope: BannerAdminScope,
  position: string | null | undefined,
): position is AdminBannerPosition {
  return positionsForScope(scope).includes(position as AdminBannerPosition);
}

export type { LayoutBannerPosition };
