import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductSkuConflictError } from "./planProductImportVariants";
import {
  ArchivedProductImportError,
  ProductSalePriceImportError,
  updateExistingProductImport,
} from "./updateExistingProductImport";

const getAdminProduct = vi.fn();
const getAdminProductVariantsForImport = vi.fn();
const findAdminVariantOwnerBySku = vi.fn();
const saveProductAdmin = vi.fn();
const listAdminPromotions = vi.fn();
const setDefaultVariantOffer = vi.fn();
const uploadAdminImage = vi.fn();
const deleteAdminImages = vi.fn();

vi.mock("@/lib/admin/gen3Products", () => ({
  getAdminProduct: (...args: unknown[]) => getAdminProduct(...args),
  getAdminProductVariantsForImport: (...args: unknown[]) =>
    getAdminProductVariantsForImport(...args),
  findAdminVariantOwnerBySku: (...args: unknown[]) =>
    findAdminVariantOwnerBySku(...args),
}));

vi.mock("@/lib/admin/saveProductAdmin", () => ({
  saveProductAdmin: (...args: unknown[]) => saveProductAdmin(...args),
}));

vi.mock("@/lib/admin/gen3Promotions", () => ({
  listAdminPromotions: (...args: unknown[]) => listAdminPromotions(...args),
  setDefaultVariantOffer: (...args: unknown[]) =>
    setDefaultVariantOffer(...args),
}));

vi.mock("@/lib/media/adminImageClient", () => ({
  uploadAdminImage: (...args: unknown[]) => uploadAdminImage(...args),
  deleteAdminImages: (...args: unknown[]) => deleteAdminImages(...args),
}));

const allowedLanguages = new Set(["en", "zh"]);

const currentProduct = {
  slug: "vecaro-arc-watch",
  currency: "USD",
  name: { en: "Old Watch", zh: "旧手表" },
  description: { en: "Old copy" },
  imageKeys: ["old-gallery.jpg"],
  categorySlug: "wearables",
  brandSlug: "vecaro",
  sortOrder: 1,
  hasVariants: true,
  isPublished: true,
  fulfillmentType: "PHYSICAL",
  saleStartAt: null,
  specifications: { en: { Case: "Old" } },
  detailContent: { en: "<p>Old</p>" },
  seoTitle: { en: "Old SEO" },
  seoDescription: { en: "Old desc" },
  weight: 0.2,
  dimensions: { length: 1, width: 1, height: 1 },
};

const storeVariants = [
  {
    id: "uuid-black",
    sku: "VC-WATCH",
    productSlug: "vecaro-arc-watch",
    variantName: null,
    price: 239,
    stock: 8,
    attributes: { en: { Band: "Black" } },
    imageKeys: ["old-black.jpg"],
    soldIndividually: false,
    outOfStockReason: null,
    outOfStockMessage: null,
    externalLink: null,
    isActive: true,
  },
  {
    id: "uuid-store",
    sku: "VC-WATCH-STORE",
    productSlug: "vecaro-arc-watch",
    variantName: null,
    price: 239,
    stock: 3,
    attributes: { en: { Band: "Store" } },
    imageKeys: ["store.jpg"],
    soldIndividually: false,
    outOfStockReason: null,
    outOfStockMessage: null,
    externalLink: null,
    isActive: false,
  },
];

const packProduct = {
  name: { en: "Arc Smartwatch", zh: "Arc 弧面智能手表" },
  description: { en: "New copy" },
  brandSlug: "vecaro",
  categorySlug: "wearables",
  hasVariants: true,
  isPublished: true,
  currency: "USD",
  variants: [
    {
      sku: "VC-WATCH",
      price: { USD: "249" },
      salePrice: { USD: "219" },
      stock: 26,
      attributes: { en: { Band: "Black" } },
    },
    {
      sku: "VC-WATCH-MIST-GRAY",
      price: { USD: "249" },
      salePrice: { USD: "219" },
      stock: 12,
      attributes: { en: { Band: "Mist Gray" } },
    },
  ],
};

describe("updateExistingProductImport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAdminProduct.mockResolvedValue(currentProduct);
    getAdminProductVariantsForImport.mockResolvedValue({
      variants: storeVariants,
      tagSlugs: ["wearable"],
    });
    findAdminVariantOwnerBySku.mockImplementation(async (sku: string) => {
      const current = storeVariants.find((variant) => variant.sku === sku);
      return current
        ? {
            id: current.id,
            sku,
            productSlug: current.productSlug,
            isActive: current.isActive,
          }
        : null;
    });
    saveProductAdmin.mockResolvedValue({
      success: true,
      slug: "vecaro-arc-watch",
      variantIds: ["uuid-black", "uuid-mist", "uuid-store"],
    });
    listAdminPromotions.mockResolvedValue([
      {
        discountType: "VARIANT_RULES",
        variantRules: {
          "uuid-black": { discountType: "FIXED_PRICE", discountValue: 199 },
        },
      },
    ]);
    setDefaultVariantOffer.mockResolvedValue(undefined);
  });

  it("keeps original SKU IDs, store stock, and extra store SKUs", async () => {
    await updateExistingProductImport({
      slug: "vecaro-arc-watch",
      product: packProduct,
      allowedLanguages,
      galleryImages: [],
      detailImages: [],
      variantImages: [],
      validTagSlugs: new Set(["wearable"]),
      overwriteStock: false,
    });

    expect(saveProductAdmin).toHaveBeenCalledTimes(1);
    const payload = saveProductAdmin.mock.calls[0][0];
    expect(payload.mode).toBe("update");
    expect(payload.product.imageKeys).toEqual(["old-gallery.jpg"]);
    expect(payload.variants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "uuid-black",
          sku: "VC-WATCH",
          stock: 8,
          isActive: true,
        }),
        expect.objectContaining({
          sku: "VC-WATCH-MIST-GRAY",
          stock: 12,
          isActive: true,
        }),
        expect.objectContaining({
          id: "uuid-store",
          sku: "VC-WATCH-STORE",
          stock: 3,
          isActive: false,
        }),
      ]),
    );
    expect(payload.variants[1].id).toBeUndefined();
    expect(setDefaultVariantOffer).toHaveBeenCalledWith(
      "uuid-black",
      { discountType: "FIXED_PRICE", discountValue: 219 },
      { discountType: "FIXED_PRICE", discountValue: 199 },
    );
    expect(setDefaultVariantOffer).toHaveBeenCalledWith(
      "uuid-mist",
      { discountType: "FIXED_PRICE", discountValue: 219 },
      null,
    );
  });

  it("clears a default sale price when the pack omits it", async () => {
    await updateExistingProductImport({
      slug: "vecaro-arc-watch",
      product: {
        ...packProduct,
        variants: [
          {
            sku: "VC-WATCH",
            price: { USD: "249" },
            salePrice: {},
            stock: 26,
            attributes: { en: { Band: "Black" } },
          },
        ],
      },
      allowedLanguages,
      galleryImages: [],
      detailImages: [],
      variantImages: [],
      validTagSlugs: new Set(["wearable"]),
      overwriteStock: true,
    });

    expect(saveProductAdmin.mock.calls[0][0].variants[0].stock).toBe(26);
    expect(setDefaultVariantOffer).toHaveBeenCalledWith("uuid-black", null, {
      discountType: "FIXED_PRICE",
      discountValue: 199,
    });
  });

  it("skips an archived product", async () => {
    getAdminProduct.mockResolvedValue(null);
    await expect(
      updateExistingProductImport({
        slug: "vecaro-arc-watch",
        product: packProduct,
        allowedLanguages,
        galleryImages: [],
        detailImages: [],
        variantImages: [],
        validTagSlugs: new Set(),
        overwriteStock: false,
      }),
    ).rejects.toBeInstanceOf(ArchivedProductImportError);
    expect(saveProductAdmin).not.toHaveBeenCalled();
  });

  it("rejects a SKU that belongs to another product", async () => {
    findAdminVariantOwnerBySku.mockResolvedValue({
      id: "uuid-phone",
      sku: "VC-WATCH",
      productSlug: "vecaro-slate-phone",
      isActive: true,
    });
    await expect(
      updateExistingProductImport({
        slug: "vecaro-arc-watch",
        product: packProduct,
        allowedLanguages,
        galleryImages: [],
        detailImages: [],
        variantImages: [],
        validTagSlugs: new Set(),
        overwriteStock: false,
      }),
    ).rejects.toBeInstanceOf(ProductSkuConflictError);
    expect(saveProductAdmin).not.toHaveBeenCalled();
  });

  it("reports a sale-price failure after the product is saved", async () => {
    setDefaultVariantOffer.mockRejectedValue(new Error("STALE_OFFER"));
    await expect(
      updateExistingProductImport({
        slug: "vecaro-arc-watch",
        product: packProduct,
        allowedLanguages,
        galleryImages: [],
        detailImages: [],
        variantImages: [],
        validTagSlugs: new Set(["wearable"]),
        overwriteStock: false,
      }),
    ).rejects.toBeInstanceOf(ProductSalePriceImportError);
    expect(saveProductAdmin).toHaveBeenCalled();
    expect(deleteAdminImages).not.toHaveBeenCalled();
  });
});
