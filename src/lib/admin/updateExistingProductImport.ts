import {
  findAdminVariantOwnerBySku,
  getAdminProduct,
  getAdminProductVariantsForImport,
} from "@/lib/admin/gen3Products";
import {
  listAdminPromotions,
  setDefaultVariantOffer,
} from "@/lib/admin/gen3Promotions";
import {
  planProductImportVariants,
  ProductSkuConflictError,
  type PackedImportVariant,
} from "@/lib/admin/planProductImportVariants";
import { saveProductAdmin } from "@/lib/admin/saveProductAdmin";
import {
  overlayLocalizedFields,
  overlayLocalizedLanguages,
  stringifyLocalizedRecord,
} from "@/lib/i18n/mergeMissingImportLanguages";
import {
  omitDisabledLanguageKeys,
  stringifyEnabledLocalized,
} from "@/lib/i18n/enabledImportLanguages";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import {
  OfficialImageCommitError,
  OfficialImagesMissingError,
  collectDetailContentImageFilenames,
  mapFilenamesToStorageKeys,
  missingImageNames,
  officialExternalVariantsHaveLinks,
  officialProductFulfillmentType,
  officialProductNeedsExternalLinks,
  officialVariantExternalLink,
  rewriteProductDetailContentImages,
  shortFileContentHash,
  variantImageFilenamesFromJson,
} from "@/utils/officialImportHelpers";
import type { VariantRule } from "@/lib/kit/resolveEffectivePrice";

type PackProduct = {
  name?: unknown;
  description?: unknown;
  detailContent?: unknown;
  specifications?: unknown;
  seoTitle?: unknown;
  seoDescription?: unknown;
  brandSlug?: string;
  categorySlug?: string;
  hasVariants?: boolean;
  isPublished?: boolean;
  fulfillmentType?: string;
  saleStartAt?: string;
  sortOrder?: number;
  currency?: string;
  weight?: number;
  dimensions?: unknown;
  tagSlugs?: unknown;
  variants?: Array<{
    sku?: string;
    price?: unknown;
    salePrice?: Record<string, number | string>;
    stock?: number;
    soldIndividually?: unknown;
    attributes?: unknown;
    images?: unknown;
    externalLink?: unknown;
    outOfStockMessage?: unknown;
  }>;
};

export class ArchivedProductImportError extends Error {
  slug: string;
  constructor(slug: string) {
    super(`Archived product ${slug} cannot be updated by import`);
    this.name = "ArchivedProductImportError";
    this.slug = slug;
  }
}

export class ProductSalePriceImportError extends Error {
  sku: string;
  constructor(sku: string, message: string) {
    super(message);
    this.name = "ProductSalePriceImportError";
    this.sku = sku;
  }
}

async function uploadProductImage(imageFile: File): Promise<string> {
  try {
    return await uploadAdminImage(imageFile, "zivo-gallery/shelfitems");
  } catch (error) {
    console.error("Product image upload failed:", error);
    throw new OfficialImageCommitError(imageFile.name);
  }
}

function localizedOutOfStockMessage(
  value: unknown,
  allowedLanguages: ReadonlySet<string>,
): Record<string, string> | null {
  const enabled = stringifyEnabledLocalized(value, allowedLanguages);
  if (!enabled) return null;
  try {
    const parsed = JSON.parse(enabled) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function currentDefaultOffer(
  variantId: string,
): Promise<VariantRule | null> {
  const promotions = await listAdminPromotions();
  const campaign = promotions.find(
    (promotion) => promotion.discountType === "VARIANT_RULES",
  );
  return (campaign?.variantRules?.[variantId] ?? null) as VariantRule | null;
}

async function applyPackSalePrices(
  slug: string,
  planned: Array<{ sku: string; salePrice?: number; fromPack: boolean }>,
  variantIdsBySku: Map<string, string>,
) {
  for (const variant of planned) {
    if (!variant.fromPack) continue;
    const id = variantIdsBySku.get(variant.sku);
    if (!id) {
      throw new ProductSalePriceImportError(
        variant.sku,
        `Sale price update failed for ${variant.sku}: variant id missing`,
      );
    }
    const previous = await currentDefaultOffer(id);
    const next =
      variant.salePrice != null
        ? ({
            discountType: "FIXED_PRICE",
            discountValue: variant.salePrice,
          } satisfies VariantRule)
        : null;
    if (!next && !previous) continue;
    if (
      next &&
      previous &&
      previous.discountType === next.discountType &&
      previous.discountValue === next.discountValue
    ) {
      continue;
    }
    try {
      await setDefaultVariantOffer(id, next, previous);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "sale price update failed";
      throw new ProductSalePriceImportError(
        variant.sku,
        `Sale price update failed for ${slug} / ${variant.sku}: ${message}`,
      );
    }
  }
}

/** Update a matched product from the pack. Extra store SKUs stay, old images stay. */
export async function updateExistingProductImport(params: {
  slug: string;
  product: PackProduct;
  allowedLanguages: ReadonlySet<string>;
  galleryImages: File[];
  detailImages: File[];
  variantImages: File[];
  validTagSlugs: ReadonlySet<string>;
  overwriteStock: boolean;
}): Promise<{ uploadedPaths: string[] }> {
  const current = await getAdminProduct(params.slug);
  if (!current) throw new ArchivedProductImportError(params.slug);

  const { variants: storeVariants, tagSlugs: currentTagSlugs } =
    await getAdminProductVariantsForImport(params.slug);

  const uploadedPaths: string[] = [];
  let saved = false;
  try {
    const detailSource = omitDisabledLanguageKeys(
      params.product.detailContent,
      params.allowedLanguages,
    );
    const referencedImages = [
      ...(Array.isArray(params.product.variants)
        ? params.product.variants.flatMap((variant) =>
            variant && typeof variant === "object"
              ? variantImageFilenamesFromJson(variant)
              : [],
          )
        : []),
      ...collectDetailContentImageFilenames(detailSource),
    ];
    const missingImages = missingImageNames(referencedImages, [
      ...params.galleryImages.map((file) => file.name),
      ...params.detailImages.map((file) => file.name),
      ...params.variantImages.map((file) => file.name),
    ]);
    if (missingImages.length > 0) {
      throw new OfficialImagesMissingError(missingImages);
    }

    const imageKeys: string[] = [];
    const imageHashToKey = new Map<string, string>();
    const sortedGallery = [...params.galleryImages].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const imageFile of sortedGallery) {
      const key = await uploadProductImage(imageFile);
      uploadedPaths.push(key);
      imageKeys.push(key);
      const hash = await shortFileContentHash(imageFile);
      if (!imageHashToKey.has(hash)) imageHashToKey.set(hash, key);
    }

    const detailFilenameToKey = new Map<string, string>();
    const sortedDetail = [...params.detailImages].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const imageFile of sortedDetail) {
      const key = await uploadProductImage(imageFile);
      uploadedPaths.push(key);
      detailFilenameToKey.set(imageFile.name, key);
    }

    const variantFilenameToKey = new Map<string, string>();
    const sortedVariantImages = [...params.variantImages].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (let g = 0; g < sortedGallery.length; g++) {
      variantFilenameToKey.set(sortedGallery[g].name, imageKeys[g]);
    }
    for (const imageFile of sortedVariantImages) {
      const hash = await shortFileContentHash(imageFile);
      const reused = imageHashToKey.get(hash);
      if (reused) {
        variantFilenameToKey.set(imageFile.name, reused);
        continue;
      }
      const key = await uploadProductImage(imageFile);
      uploadedPaths.push(key);
      imageHashToKey.set(hash, key);
      variantFilenameToKey.set(imageFile.name, key);
    }
    for (const [name, key] of variantFilenameToKey) {
      if (!detailFilenameToKey.has(name)) {
        detailFilenameToKey.set(name, key);
      }
    }

    const rewrittenDetail = rewriteProductDetailContentImages(
      detailSource,
      detailFilenameToKey,
    );
    const unresolvedDetailImages =
      collectDetailContentImageFilenames(rewrittenDetail);
    if (unresolvedDetailImages.length > 0) {
      throw new OfficialImagesMissingError(unresolvedDetailImages);
    }

    const overlaid = overlayLocalizedFields(
      current,
      {
        name: params.product.name,
        description: params.product.description,
        specifications: params.product.specifications,
        seoTitle: params.product.seoTitle,
        seoDescription: params.product.seoDescription,
      },
      ["name", "description", "specifications", "seoTitle", "seoDescription"],
      params.allowedLanguages,
    );
    const detailMerge = overlayLocalizedLanguages(
      current.detailContent,
      rewrittenDetail,
      params.allowedLanguages,
    );
    if (!overlaid.values.name) {
      throw new Error("Product name is required");
    }

    const currency = params.product.currency || current.currency || "USD";
    const packVariants: PackedImportVariant[] = [];
    const skuOwners = new Map<string, string>();
    if (Array.isArray(params.product.variants)) {
      for (const variant of params.product.variants) {
        const sku = variant.sku?.trim();
        if (!sku) continue;
        const requested = variantImageFilenamesFromJson(variant);
        const variantImageKeys = mapFilenamesToStorageKeys(
          requested,
          variantFilenameToKey,
        );
        if (variantImageKeys.length !== requested.length) {
          throw new OfficialImagesMissingError(
            missingImageNames(requested, variantFilenameToKey.keys()),
          );
        }
        const owner = await findAdminVariantOwnerBySku(sku);
        if (owner) skuOwners.set(sku, owner.productSlug);
        const currentVariant = storeVariants.find((row) => row.sku === sku);
        const overlaidAttributes = overlayLocalizedLanguages(
          currentVariant?.attributes,
          variant.attributes || {},
          params.allowedLanguages,
        );
        const overlaidOutOfStock = overlayLocalizedLanguages(
          currentVariant?.outOfStockMessage,
          variant.outOfStockMessage,
          params.allowedLanguages,
        );
        packVariants.push({
          sku,
          price: variant.price ?? {},
          salePrice: variant.salePrice,
          stock: variant.stock,
          soldIndividually: variant.soldIndividually === true,
          attributes:
            stringifyLocalizedRecord(overlaidAttributes.value) ?? "{}",
          imageKeys: variantImageKeys,
          externalLink: officialVariantExternalLink(variant.externalLink),
          outOfStockMessage:
            (overlaidOutOfStock.value as Record<string, string> | null) ??
            localizedOutOfStockMessage(
              variant.outOfStockMessage,
              params.allowedLanguages,
            ),
        });
      }
    }

    const fulfillmentType = officialProductFulfillmentType(
      params.product.fulfillmentType ?? current.fulfillmentType,
    );
    if (
      officialProductNeedsExternalLinks(fulfillmentType) &&
      !officialExternalVariantsHaveLinks(params.product.variants)
    ) {
      throw new Error("External purchase link required");
    }

    const planned = planProductImportVariants({
      slug: params.slug,
      currency,
      overwriteStock: params.overwriteStock,
      packVariants,
      storeVariants: storeVariants.map((variant) => ({
        ...variant,
        outOfStockMessage: variant.outOfStockMessage,
      })),
      skuOwners,
    });

    const packTagSlugs = Array.isArray(params.product.tagSlugs)
      ? params.product.tagSlugs
          .filter((slug: unknown): slug is string => typeof slug === "string")
          .map((slug) => slug.trim())
          .filter((slug) => params.validTagSlugs.has(slug))
      : currentTagSlugs;

    const result = await saveProductAdmin({
      mode: "update",
      product: {
        name: stringifyLocalizedRecord(overlaid.values.name) ?? "",
        slug: params.slug,
        description: stringifyLocalizedRecord(overlaid.values.description),
        imageKeys: imageKeys.length > 0 ? imageKeys : current.imageKeys,
        detailContent: detailMerge.value
          ? JSON.stringify(detailMerge.value)
          : undefined,
        brandSlug: params.product.brandSlug || current.brandSlug || undefined,
        categorySlug:
          params.product.categorySlug || current.categorySlug || undefined,
        hasVariants:
          params.product.hasVariants ??
          (planned.filter((variant) => variant.isActive).length > 1 ||
            current.hasVariants),
        isPublished: params.product.isPublished ?? current.isPublished,
        fulfillmentType,
        saleStartAt: params.product.saleStartAt ?? current.saleStartAt,
        sortOrder: params.product.sortOrder ?? current.sortOrder,
        specifications: stringifyLocalizedRecord(
          overlaid.values.specifications,
        ),
        currency,
        weight: params.product.weight ?? current.weight,
        dimensions: params.product.dimensions
          ? JSON.stringify(params.product.dimensions)
          : current.dimensions
            ? JSON.stringify(current.dimensions)
            : undefined,
        seoTitle: stringifyLocalizedRecord(overlaid.values.seoTitle),
        seoDescription: stringifyLocalizedRecord(
          overlaid.values.seoDescription,
        ),
      },
      variants: planned.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        variantName: variant.variantName,
        price: variant.price,
        stock: variant.stock,
        soldIndividually: variant.soldIndividually,
        outOfStockReason: variant.outOfStockReason,
        outOfStockMessage: variant.outOfStockMessage
          ? JSON.stringify(variant.outOfStockMessage)
          : null,
        attributes: variant.attributes,
        imageKeys: variant.imageKeys,
        isActive: variant.isActive,
        externalLink: variant.externalLink,
      })),
      tagSlugs: packTagSlugs,
    });
    if (!result.success) throw new Error(result.message);
    saved = true;

    const variantIdsBySku = new Map<string, string>();
    planned.forEach((variant, index) => {
      const id = result.variantIds[index] ?? variant.id;
      if (id) variantIdsBySku.set(variant.sku, id);
    });
    await applyPackSalePrices(params.slug, planned, variantIdsBySku);
    return { uploadedPaths };
  } catch (error) {
    if (!saved && uploadedPaths.length > 0) {
      await deleteAdminImages(uploadedPaths);
    }
    throw error;
  }
}

export { ProductSkuConflictError };
