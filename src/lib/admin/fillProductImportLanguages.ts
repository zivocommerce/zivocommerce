import {
  getAdminProduct,
  getAdminProductRelations,
  updateAdminProductLocalizedFields,
  updateAdminVariantLocalizedFields,
} from "@/lib/admin/gen3Products";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import {
  fillMissingLocalizedFields,
  mergeMissingLocalizedLanguages,
} from "@/lib/i18n/mergeMissingImportLanguages";
import {
  OfficialImageCommitError,
  OfficialImagesMissingError,
  collectDetailContentImageFilenames,
  missingImageNames,
  rewriteProductDetailContentImages,
} from "@/utils/officialImportHelpers";

type PackVariant = {
  sku?: string;
  attributes?: unknown;
  outOfStockMessage?: unknown;
};

async function uploadProductImage(imageFile: File): Promise<string> {
  try {
    return await uploadAdminImage(imageFile, "zivo-gallery/shelfitems");
  } catch (error) {
    console.error("Product image upload failed:", error);
    throw new OfficialImageCommitError(imageFile.name);
  }
}

/** Fill missing enabled languages on an existing product. Prices, stock, and images stay. */
export async function fillExistingProductImportLanguages(params: {
  slug: string;
  product: {
    name?: unknown;
    description?: unknown;
    detailContent?: unknown;
    specifications?: unknown;
    seoTitle?: unknown;
    seoDescription?: unknown;
    variants?: PackVariant[];
  };
  allowedLanguages: ReadonlySet<string>;
  imageFiles: File[];
}): Promise<{ changed: boolean; uploadedPaths: string[] }> {
  const current = await getAdminProduct(params.slug);
  if (!current) return { changed: false, uploadedPaths: [] };

  const uploadedPaths: string[] = [];
  let saved = false;
  try {
    const result = await fillExistingProductImportLanguagesInner(
      params,
      current,
      uploadedPaths,
      () => {
        saved = true;
      },
    );
    return result;
  } catch (error) {
    if (!saved && uploadedPaths.length > 0) {
      await deleteAdminImages(uploadedPaths);
    }
    throw error;
  }
}

async function fillExistingProductImportLanguagesInner(
  params: {
    slug: string;
    product: {
      name?: unknown;
      description?: unknown;
      detailContent?: unknown;
      specifications?: unknown;
      seoTitle?: unknown;
      seoDescription?: unknown;
      variants?: PackVariant[];
    };
    allowedLanguages: ReadonlySet<string>;
    imageFiles: File[];
  },
  current: NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>,
  uploadedPaths: string[],
  markSaved: () => void,
): Promise<{ changed: boolean; uploadedPaths: string[] }> {
  const filled = fillMissingLocalizedFields(
    {
      name: current.name,
      description: current.description,
      specifications: current.specifications,
      seoTitle: current.seoTitle,
      seoDescription: current.seoDescription,
    },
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

  const detailMerge = mergeMissingLocalizedLanguages(
    current.detailContent,
    params.product.detailContent,
    params.allowedLanguages,
  );
  let detailContent = detailMerge.value;

  if (detailMerge.changed && detailMerge.value) {
    const missingOnly: Record<string, unknown> = {};
    for (const [language, html] of Object.entries(detailMerge.value)) {
      const previous = current.detailContent?.[language];
      if (previous && previous.trim()) continue;
      missingOnly[language] = html;
    }
    const referenced = collectDetailContentImageFilenames(missingOnly);
    const filesByName = new Map(
      params.imageFiles.map((file) => [file.name, file]),
    );
    const missing = missingImageNames(referenced, filesByName.keys());
    if (missing.length > 0) {
      throw new OfficialImagesMissingError(missing);
    }
    const filenameToKey = new Map<string, string>();
    for (const imageName of referenced) {
      const imageFile = filesByName.get(imageName);
      if (!imageFile) throw new OfficialImagesMissingError([imageName]);
      const key = await uploadProductImage(imageFile);
      uploadedPaths.push(key);
      filenameToKey.set(imageName, key);
    }
    const rewritten = rewriteProductDetailContentImages(
      missingOnly,
      filenameToKey,
    ) as Record<string, unknown>;
    detailContent = { ...detailMerge.value, ...rewritten };
  }

  const { variants } = await getAdminProductRelations(params.slug);
  const packVariants = Array.isArray(params.product.variants)
    ? params.product.variants
    : [];
  const packBySku = new Map(
    packVariants
      .filter((variant) => variant.sku?.trim())
      .map((variant) => [variant.sku!.trim(), variant]),
  );

  let variantsChanged = false;
  const variantUpdates: Array<{
    id: string;
    attributes: unknown;
    outOfStockMessage: Record<string, unknown> | null;
  }> = [];

  for (const variant of variants) {
    const packVariant = packBySku.get(variant.sku);
    if (!packVariant) continue;
    const attributes = mergeMissingLocalizedLanguages(
      variant.attributes,
      packVariant.attributes,
      params.allowedLanguages,
    );
    const outOfStockMessage = mergeMissingLocalizedLanguages(
      variant.outOfStockMessage,
      packVariant.outOfStockMessage,
      params.allowedLanguages,
    );
    if (!attributes.changed && !outOfStockMessage.changed) continue;
    variantsChanged = true;
    variantUpdates.push({
      id: variant.id,
      attributes: attributes.value ?? variant.attributes ?? {},
      outOfStockMessage: outOfStockMessage.value,
    });
  }

  const productChanged = filled.changed || detailMerge.changed;
  if (!productChanged && !variantsChanged) {
    return { changed: false, uploadedPaths };
  }

  if (productChanged) {
    if (!filled.values.name) {
      throw new Error("Product name is required");
    }
    await updateAdminProductLocalizedFields(params.slug, {
      name: filled.values.name,
      description: filled.values.description,
      detailContent,
      specifications: filled.values.specifications,
      seoTitle: filled.values.seoTitle,
      seoDescription: filled.values.seoDescription,
    });
    markSaved();
  }

  for (const update of variantUpdates) {
    await updateAdminVariantLocalizedFields(update.id, {
      attributes: update.attributes,
      outOfStockMessage: update.outOfStockMessage,
    });
  }

  return { changed: true, uploadedPaths };
}
