/** Homepage carousel slides. */
export const BANNER_POSITION_HOME = "HOME";

/** Homepage promo blocks under the catalog. Distinct from the carousel. */
export const BANNER_POSITION_BLOCK = "BLOCK";

/** Shared inner-page hero background and tagline. The page title stays on the page. */
export const BANNER_POSITION_PAGE_HERO = "PAGE_HERO";

/** Band above the footer. */
export const BANNER_POSITION_CTA = "CTA";

/** Inner-page hero and footer band. */
export const PLACEMENT_POSITIONS = [
  BANNER_POSITION_PAGE_HERO,
  BANNER_POSITION_CTA,
] as const;

/** Positions imported from the `layout/` pack (feature banners + page chrome). */
export const LAYOUT_BANNER_POSITIONS = [
  BANNER_POSITION_BLOCK,
  ...PLACEMENT_POSITIONS,
] as const;

/** Positions managed on the Admin carousel and layout pages. */
export const ADMIN_BANNER_POSITIONS = [
  BANNER_POSITION_HOME,
  ...LAYOUT_BANNER_POSITIONS,
] as const;

export type AdminBannerPosition = (typeof ADMIN_BANNER_POSITIONS)[number];
export type PlacementBannerPosition = (typeof PLACEMENT_POSITIONS)[number];
export type LayoutBannerPosition = (typeof LAYOUT_BANNER_POSITIONS)[number];

export function isAdminBannerPosition(
  value: string | null | undefined,
): value is AdminBannerPosition {
  return ADMIN_BANNER_POSITIONS.includes(value as AdminBannerPosition);
}

export function isPlacementBannerPosition(
  value: string | null | undefined,
): value is PlacementBannerPosition {
  return PLACEMENT_POSITIONS.includes(value as PlacementBannerPosition);
}

export function isLayoutBannerPosition(
  value: string | null | undefined,
): value is LayoutBannerPosition {
  return LAYOUT_BANNER_POSITIONS.includes(value as LayoutBannerPosition);
}

/** Page hero and footer band may be a photo, a solid color, or both. */
export function isColorCapableBannerPosition(
  value: string | null | undefined,
): boolean {
  return value === BANNER_POSITION_PAGE_HERO || value === BANNER_POSITION_CTA;
}

/** Storefront paints this many blocks: two cards, then one wide band. */
export const HOME_BLOCK_SLOT_COUNT = 3;

export function takeHomeBlockSlots<T>(items: T[]): Array<T | null> {
  const slots: Array<T | null> = Array.from(
    { length: HOME_BLOCK_SLOT_COUNT },
    () => null,
  );
  items.slice(0, HOME_BLOCK_SLOT_COUNT).forEach((item, index) => {
    slots[index] = item;
  });
  return slots;
}
