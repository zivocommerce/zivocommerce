export type LineAvailability = "ok" | "soldOut" | "unavailable";

type AvailabilityProduct = {
  isPublished?: boolean | null;
} | null;

type AvailabilityVariant = {
  isActive?: boolean | null;
  stock?: number | null;
} | null;

/** Missing / unpublished catalog → unavailable; stock 0 → sold out. */
export function getLineAvailability(
  product?: AvailabilityProduct,
  variant?: AvailabilityVariant,
): LineAvailability {
  if (
    !product ||
    !variant ||
    product.isPublished === false ||
    variant.isActive === false
  ) {
    return "unavailable";
  }
  if ((variant.stock ?? 0) <= 0) return "soldOut";
  return "ok";
}
