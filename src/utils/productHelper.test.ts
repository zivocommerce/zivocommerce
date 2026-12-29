import { describe, expect, it } from "vitest";
import { parseProductData } from "./productHelper";

describe("parseProductData tags", () => {
  it("keeps the tag slug so storefront badges can link", () => {
    const product = parseProductData(
      {
        slug: "sample-product",
        name: { en: "Sample Product" },
        tags: [
          {
            tagSlug: "best-seller",
            tag: {
              slug: "best-seller",
              name: { en: "Best Seller" },
              color: "#ea580c",
            },
          },
        ],
      },
      "en",
    );

    expect(product.tags).toEqual([
      { slug: "best-seller", name: "Best Seller", color: "#ea580c" },
    ]);
  });

  it("falls back to ProductTag.tagSlug when nested tag.slug is missing", () => {
    const product = parseProductData(
      {
        slug: "sample-product",
        name: { en: "Sample Product" },
        tags: [
          {
            tagSlug: "new-arrival",
            tag: { name: { en: "New Arrival" } },
          },
        ],
      },
      "en",
    );

    expect(product.tags?.[0]?.slug).toBe("new-arrival");
  });
});

describe("parseProductData prices", () => {
  it("shows no list or sale price when variants have not been loaded", () => {
    const product = parseProductData(
      {
        slug: "sample-product",
        name: { en: "Sample Product" },
      },
      "en",
    );

    expect(product.price).toBe(0);
    expect(product.salePrice).toBeUndefined();
  });

  it("keeps the list price after a cleared sale price", () => {
    const product = parseProductData(
      {
        slug: "sample-product",
        name: { en: "Sample Product" },
        variants: [
          {
            id: "v1",
            stock: 0,
            price: { USD: "890" },
            salePrice: null,
          },
        ],
      },
      "en",
    );

    expect(product.price).toBe(890);
    expect(product.salePrice).toBeUndefined();
  });

  it("reuses the stored amount when the store currency changes", () => {
    const product = parseProductData(
      {
        slug: "sample-product",
        name: { en: "Sample Product" },
        variants: [
          {
            id: "v1",
            stock: 1,
            price: { USD: "890" },
          },
        ],
      },
      "en",
      { currency: "EUR" },
    );

    expect(product.price).toBe(890);
  });

  it("exposes a partner link on EXTERNAL cards", () => {
    const product = parseProductData(
      {
        slug: "sample-partner-product",
        name: { en: "Sample Partner Product" },
        fulfillmentType: "EXTERNAL",
        variants: [
          {
            id: "v1",
            stock: 1,
            price: { USD: "40" },
            externalLink: "https://partner.example/sample-product",
          },
        ],
      },
      "en",
    );

    expect(product.externalHref).toBe("https://partner.example/sample-product");
    expect(product.fulfillmentType).toBe("EXTERNAL");
  });
});
