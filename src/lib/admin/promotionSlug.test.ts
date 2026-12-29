import { expect, it } from "vitest";
import { validPromotionSlug, promotionSlugFromName } from "./promotionSlug";
it("reserves the default URL and validates custom slugs", () => {
  expect(validPromotionSlug("special-offers", true)).toBe(true);
  expect(validPromotionSlug("sale", true)).toBe(false);
  for (const slug of [
    "special-offers",
    undefined,
    "",
    "a--b",
    "a/2",
    "a-",
    "-a",
    "A",
    "a".repeat(121),
  ])
    expect(validPromotionSlug(slug)).toBe(false);
  expect(validPromotionSlug("sale-2026")).toBe(true);
});
it("suggests a URL from the English name", () => {
  expect(promotionSlugFromName(" Featured Device Sale! ")).toBe(
    "featured-device-sale",
  );
});
