import { describe, expect, it } from "vitest";
import {
  RELATED_PRODUCT_LIMIT,
  isScaleCatalogSlug,
  pickRelatedProductSlugs,
} from "./relatedProducts";

describe("isScaleCatalogSlug", () => {
  it("flags generated scale-pack slugs", () => {
    expect(isScaleCatalogSlug("scale-sample-product-136")).toBe(true);
    expect(isScaleCatalogSlug("sample-product")).toBe(false);
  });
});

describe("pickRelatedProductSlugs", () => {
  it("drops the current product", () => {
    expect(
      pickRelatedProductSlugs(
        [
          { slug: "sample-product", source: "category", sortOrder: 1 },
          { slug: "sample-product-b", source: "category", sortOrder: 1 },
        ],
        "sample-product",
      ),
    ).toEqual(["sample-product-b"]);
  });

  it("ranks category above brand and brand above tag", () => {
    expect(
      pickRelatedProductSlugs(
        [
          { slug: "tag-only", source: "tag", sortOrder: 50 },
          { slug: "brand-only", source: "brand", sortOrder: 1 },
          { slug: "category-hit", source: "category", sortOrder: 1 },
        ],
        "current",
      ),
    ).toEqual(["category-hit", "brand-only", "tag-only"]);
  });

  it("keeps real catalog SKUs ahead of scale rows with a higher sortOrder", () => {
    expect(
      pickRelatedProductSlugs(
        [
          { slug: "scale-hot-1", source: "category", sortOrder: 90 },
          { slug: "sample-product", source: "category", sortOrder: 2 },
        ],
        "current",
      ),
    ).toEqual(["sample-product", "scale-hot-1"]);
  });

  it("caps the list", () => {
    const slugs = pickRelatedProductSlugs(
      Array.from({ length: 12 }, (_, index) => ({
        slug: `sample-product-${index}`,
        source: "category" as const,
        sortOrder: index,
      })),
      "current",
      RELATED_PRODUCT_LIMIT,
    );
    expect(slugs).toHaveLength(RELATED_PRODUCT_LIMIT);
    expect(slugs[0]).toBe("sample-product-11");
  });
});
