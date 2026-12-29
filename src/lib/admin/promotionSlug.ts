import { DEFAULT_PROMOTION_SLUG } from "../kit/defaultPromotion";

export function promotionSlugFromName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 100)
    .replace(/^-|-$/g, "");
}

export function validPromotionSlug(
  slug: unknown,
  isDefault = false,
): slug is string {
  return (
    typeof slug === "string" &&
    slug.length <= 120 &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) &&
    (slug === DEFAULT_PROMOTION_SLUG) === isDefault
  );
}
