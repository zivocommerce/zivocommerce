import { describe, expect, it } from "vitest";
import {
  planProductImportVariants,
  ProductSkuConflictError,
  type StoreImportVariant,
} from "./planProductImportVariants";

const storeVariant = (
  overrides: Partial<StoreImportVariant> &
    Pick<StoreImportVariant, "id" | "sku">,
): StoreImportVariant => ({
  productSlug: "arc-watch",
  variantName: null,
  price: 219,
  stock: 8,
  attributes: { en: { Band: "Black" } },
  imageKeys: ["old-black.jpg"],
  soldIndividually: false,
  outOfStockReason: null,
  outOfStockMessage: null,
  externalLink: null,
  isActive: true,
  ...overrides,
});

describe("planProductImportVariants", () => {
  it("keeps the original UUID, store stock, and extra store SKUs", () => {
    const planned = planProductImportVariants({
      slug: "arc-watch",
      currency: "USD",
      overwriteStock: false,
      packVariants: [
        {
          sku: "VC-WATCH",
          price: { USD: "229" },
          stock: 26,
          attributes: '{"en":{"Band":"Black"}}',
          imageKeys: ["new-black.jpg"],
        },
        {
          sku: "VC-WATCH-MIST-GRAY",
          price: { USD: "249" },
          stock: 12,
          attributes: '{"en":{"Band":"Mist Gray"}}',
          imageKeys: ["mist.jpg"],
        },
      ],
      storeVariants: [
        storeVariant({ id: "uuid-black", sku: "VC-WATCH", stock: 8 }),
        storeVariant({
          id: "uuid-extra",
          sku: "VC-WATCH-STORE",
          stock: 3,
          isActive: false,
        }),
      ],
      skuOwners: new Map([
        ["VC-WATCH", "arc-watch"],
        ["VC-WATCH-STORE", "arc-watch"],
      ]),
    });

    expect(planned).toHaveLength(3);
    expect(planned[0]).toMatchObject({
      id: "uuid-black",
      sku: "VC-WATCH",
      stock: 8,
      isActive: true,
      imageKeys: ["new-black.jpg"],
    });
    expect(planned[1]).toMatchObject({
      sku: "VC-WATCH-MIST-GRAY",
      stock: 12,
      isActive: true,
    });
    expect(planned[1].id).toBeUndefined();
    expect(planned[2]).toMatchObject({
      id: "uuid-extra",
      sku: "VC-WATCH-STORE",
      stock: 3,
      isActive: false,
    });
  });

  it("reactivates a pack SKU that the store had disabled", () => {
    const planned = planProductImportVariants({
      slug: "arc-watch",
      currency: "USD",
      overwriteStock: true,
      packVariants: [
        {
          sku: "VC-WATCH",
          price: { USD: "219" },
          stock: 26,
          attributes: "{}",
          imageKeys: [],
        },
      ],
      storeVariants: [
        storeVariant({
          id: "uuid-black",
          sku: "VC-WATCH",
          isActive: false,
          stock: 1,
        }),
      ],
      skuOwners: new Map([["VC-WATCH", "arc-watch"]]),
    });

    expect(planned[0]).toMatchObject({
      id: "uuid-black",
      isActive: true,
      stock: 26,
    });
  });

  it("rejects a SKU that belongs to another product", () => {
    expect(() =>
      planProductImportVariants({
        slug: "arc-watch",
        currency: "USD",
        overwriteStock: false,
        packVariants: [
          {
            sku: "VC-PHONE",
            price: { USD: "99" },
            attributes: "{}",
            imageKeys: [],
          },
        ],
        storeVariants: [],
        skuOwners: new Map([["VC-PHONE", "slate-phone"]]),
      }),
    ).toThrow(ProductSkuConflictError);
  });
});
