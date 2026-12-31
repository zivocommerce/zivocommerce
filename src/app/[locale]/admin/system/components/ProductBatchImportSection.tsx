"use client";
import {
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { isSvgFile, richTextProblems } from "@/lib/richText/policy";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  omitDisabledLanguageKeys,
  stringifyEnabledLocalized,
} from "@/lib/i18n/enabledImportLanguages";
import { useAllowedImportLanguages } from "@/lib/i18n/useAllowedImportLanguages";
import FolderImportControls from "./FolderImportControls";
import {
  getAdminTaxonomyOptions,
  productSlugExists,
} from "@/lib/admin/gen3Products";
import { fillExistingProductImportLanguages } from "@/lib/admin/fillProductImportLanguages";
import {
  ArchivedProductImportError,
  ProductSalePriceImportError,
  updateExistingProductImport,
} from "@/lib/admin/updateExistingProductImport";
import { ProductSkuConflictError } from "@/lib/admin/planProductImportVariants";
import { saveProductAdmin } from "@/lib/admin/saveProductAdmin";
import { listGen3ShippingTemplates } from "@/lib/shipping/gen3Shipping";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  buildShippingTemplateNameMap,
  collectDetailContentImageFilenames,
  isProductImageFile,
  missingImageNames,
  OfficialImageCommitError,
  OfficialImagesMissingError,
  resolveProductImageKind,
  resolveShippingTemplateId,
  rewriteProductDetailContentImages,
  variantImageFilenamesFromJson,
  mapFilenamesToStorageKeys,
  shortFileContentHash,
  officialExternalVariantsHaveLinks,
  officialProductFulfillmentType,
  officialProductNeedsExternalLinks,
  officialVariantExternalLink,
} from "@/utils/officialImportHelpers";
import { buildSlugSet } from "@/utils/testImportDedup";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  isOfficialPackSidecarFile,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface ProductBatchImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type ProductFolderFiles = {
  json?: File;
  galleryImages: File[];
  detailImages: File[];
  variantImages: File[];
};

async function uploadProductImage(imageFile: File): Promise<string> {
  try {
    return await uploadAdminImage(imageFile, "zivo-gallery/shelfitems");
  } catch (error) {
    console.error("Product image upload failed:", error);
    throw new OfficialImageCommitError(imageFile.name);
  }
}

export default function ProductBatchImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: ProductBatchImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [batchFiles, setBatchFiles] = useState<FileList | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [overwriteStock, setOverwriteStock] = useState(false);
  const selectedCount = useOfficialImportSelectionCount(
    batchFiles,
    "productFolders",
  );

  const productFailureLabel = (folderName: string, error: unknown) => {
    if (error instanceof OfficialImagesMissingError) {
      return t("system.import.validation.imagesNotReady", {
        name: folderName,
        images: error.images.join(", "),
      });
    }
    if (error instanceof OfficialImageCommitError) {
      return t("system.import.validation.imageNotConfirmed", {
        name: folderName,
        image: error.imageName,
      });
    }
    if (error instanceof ProductSkuConflictError) {
      return t("system.import.validation.skuConflict", {
        name: folderName,
        sku: error.sku,
        owner: error.ownerSlug,
      });
    }
    if (error instanceof ArchivedProductImportError) {
      return t("system.import.validation.archivedProduct", {
        name: folderName,
        slug: error.slug,
      });
    }
    if (error instanceof ProductSalePriceImportError) {
      return t("system.import.validation.salePriceFailed", {
        name: folderName,
        sku: error.sku,
      });
    }
    const message = error instanceof Error ? error.message : folderName;
    return `${folderName} (${message})`;
  };

  const handleBatchImport = async () => {
    if (!batchFiles || batchFiles.length === 0) {
      onMessage(t("system.import.selectFolder"), "warning");
      return;
    }

    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    let successCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const failedProducts: string[] = [];

    try {
      const packCheck = await validateOfficialPack(batchFiles, "productData");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      const existingSlugs = new Set<string>();
      const [tags, shippingTemplates] = await Promise.all([
        getAdminTaxonomyOptions("catalog_tags"),
        listGen3ShippingTemplates(),
      ]);
      const validTagSlugs = buildSlugSet(tags);
      const shippingTemplateNameMap =
        buildShippingTemplateNameMap(shippingTemplates);
      const filesByFolder = new Map<string, ProductFolderFiles>();

      for (const file of Array.from(batchFiles)) {
        if (isOfficialPackSidecarFile(file)) continue;
        const pathParts = file.webkitRelativePath
          .replace(/\\/g, "/")
          .split("/");
        if (pathParts.length < 2) continue;

        let folderPath = "";
        if (file.name === "data.json") {
          folderPath = pathParts.slice(0, -1).join("/");
        } else if (isProductImageFile(file.name)) {
          const kind = resolveProductImageKind(file.webkitRelativePath);
          if (!kind) continue;
          folderPath = pathParts.slice(0, -2).join("/");
        } else {
          continue;
        }

        if (!filesByFolder.has(folderPath)) {
          filesByFolder.set(folderPath, {
            galleryImages: [],
            detailImages: [],
            variantImages: [],
          });
        }

        const folderData = filesByFolder.get(folderPath)!;

        if (file.name === "data.json") {
          folderData.json = file;
        } else if (isProductImageFile(file.name)) {
          const kind = resolveProductImageKind(file.webkitRelativePath);
          if (kind === "img") {
            folderData.galleryImages.push(file);
          } else if (kind === "detail") {
            folderData.detailImages.push(file);
          } else if (kind === "variants") {
            folderData.variantImages.push(file);
          }
        }
      }

      const folders = Array.from(filesByFolder.entries());

      for (let i = 0; i < folders.length; i++) {
        const [
          folderPath,
          { json, galleryImages, detailImages, variantImages },
        ] = folders[i];
        const folderName = folderPath.split("/").pop() || folderPath;

        if (!json) {
          failedProducts.push(
            t("system.import.validation.missingDataJson", { name: folderName }),
          );
          continue;
        }

        let productSlug = "";
        const uploadedPaths: string[] = [];
        let saveAttempted = false;
        try {
          const text = await json.text();
          const product = JSON.parse(text);

          const detailSource = omitDisabledLanguageKeys(
            product.detailContent,
            allowedLanguages,
          );
          const issues = richTextProblems(detailSource);
          if (issues) throw new Error(t("richText.restricted", { issues }));

          const svg = [
            ...galleryImages,
            ...detailImages,
            ...variantImages,
          ].find(
            (file) => isSvgFile(file.name) || file.type === "image/svg+xml",
          );
          if (svg) throw new Error(t("richText.svgFile", { name: svg.name }));

          productSlug = String(product.slug || "").trim();
          if (!productSlug) {
            failedProducts.push(
              t("system.import.validation.missingSlugField", {
                name: folderName,
              }),
            );
            continue;
          }
          if (
            existingSlugs.has(productSlug) ||
            (await productSlugExists(productSlug))
          ) {
            existingSlugs.add(productSlug);
            if (updateExisting) {
              const updated = await updateExistingProductImport({
                slug: productSlug,
                product,
                allowedLanguages,
                galleryImages,
                detailImages,
                variantImages,
                validTagSlugs,
                overwriteStock,
              });
              uploadedPaths.push(...updated.uploadedPaths);
              updatedCount++;
            } else {
              const filled = await fillExistingProductImportLanguages({
                slug: productSlug,
                product,
                allowedLanguages,
                imageFiles: [
                  ...galleryImages,
                  ...detailImages,
                  ...variantImages,
                ],
              });
              uploadedPaths.push(...filled.uploadedPaths);
              if (filled.changed) updatedCount++;
              else skippedCount++;
            }
            onProgress(Math.round(((i + 1) / folders.length) * 100));
            continue;
          }

          const productName = omitDisabledLanguageKeys(
            product.name,
            allowedLanguages,
          );
          const productDescription = omitDisabledLanguageKeys(
            product.description,
            allowedLanguages,
          );
          const productSpecifications = omitDisabledLanguageKeys(
            product.specifications,
            allowedLanguages,
          );
          const productSeoTitle = omitDisabledLanguageKeys(
            product.seoTitle,
            allowedLanguages,
          );
          const productSeoDescription = omitDisabledLanguageKeys(
            product.seoDescription,
            allowedLanguages,
          );
          const productNameJson = stringifyEnabledLocalized(
            productName,
            allowedLanguages,
          );
          if (!productNameJson) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", {
                name: folderName,
              }),
            );
          }

          const fulfillmentType = officialProductFulfillmentType(
            product.fulfillmentType,
          );
          if (
            officialProductNeedsExternalLinks(fulfillmentType) &&
            !officialExternalVariantsHaveLinks(product.variants)
          ) {
            throw new Error(t("products.externalLinkRequired"));
          }

          const referencedImages = [
            ...(Array.isArray(product.variants)
              ? product.variants.flatMap((variant: { images?: unknown }) =>
                  variant && typeof variant === "object"
                    ? variantImageFilenamesFromJson(variant)
                    : [],
                )
              : []),
            ...collectDetailContentImageFilenames(detailSource),
          ];
          const missingImages = missingImageNames(referencedImages, [
            ...galleryImages.map((file) => file.name),
            ...detailImages.map((file) => file.name),
            ...variantImages.map((file) => file.name),
          ]);
          if (missingImages.length > 0) {
            throw new OfficialImagesMissingError(missingImages);
          }

          const imageKeys: string[] = [];
          const imageHashToKey = new Map<string, string>();
          const sortedGallery = [...galleryImages].sort((a, b) =>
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
          const sortedDetail = [...detailImages].sort((a, b) =>
            a.name.localeCompare(b.name),
          );
          for (const imageFile of sortedDetail) {
            const key = await uploadProductImage(imageFile);
            uploadedPaths.push(key);
            detailFilenameToKey.set(imageFile.name, key);
          }

          const variantFilenameToKey = new Map<string, string>();
          const sortedVariantImages = [...variantImages].sort((a, b) =>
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

          const detailContent = rewriteProductDetailContentImages(
            detailSource,
            detailFilenameToKey,
          );
          const unresolvedDetailImages =
            collectDetailContentImageFilenames(detailContent);
          if (unresolvedDetailImages.length > 0) {
            throw new OfficialImagesMissingError(unresolvedDetailImages);
          }

          const preparedVariants: Array<{
            variant: {
              sku: string;
              price: unknown;
              salePrice?: Record<string, number | string>;
              stock?: number;
              soldIndividually?: unknown;
              attributes?: unknown;
              externalLink?: unknown;
              images?: unknown;
            };
            variantImageKeys: string[];
          }> = [];
          if (Array.isArray(product.variants)) {
            for (const variant of product.variants) {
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
              preparedVariants.push({ variant, variantImageKeys });
            }
          }

          const shippingTemplateId = resolveShippingTemplateId(
            product.shippingTemplateName,
            shippingTemplateNameMap,
          );
          const tagSlugs = Array.isArray(product.tagSlugs)
            ? product.tagSlugs
                .filter(
                  (slug: unknown): slug is string => typeof slug === "string",
                )
                .map((slug: string) => slug.trim())
                .filter((slug: string) => validTagSlugs.has(slug))
            : [];
          saveAttempted = true;
          const result = await saveProductAdmin(
            {
              mode: "create",
              product: {
                name: productNameJson,
                slug: productSlug,
                description: stringifyEnabledLocalized(
                  productDescription,
                  allowedLanguages,
                ),
                imageKeys,
                detailContent: detailContent
                  ? JSON.stringify(detailContent)
                  : undefined,
                brandSlug: product.brandSlug || undefined,
                categorySlug: product.categorySlug || undefined,
                hasVariants: product.hasVariants || false,
                isPublished: product.isPublished,
                fulfillmentType,
                saleStartAt: product.saleStartAt,
                sortOrder: product.sortOrder,
                specifications: stringifyEnabledLocalized(
                  productSpecifications,
                  allowedLanguages,
                ),
                currency: product.currency,
                weight: product.weight,
                dimensions: product.dimensions
                  ? JSON.stringify(product.dimensions)
                  : undefined,
                seoTitle: stringifyEnabledLocalized(
                  productSeoTitle,
                  allowedLanguages,
                ),
                seoDescription: stringifyEnabledLocalized(
                  productSeoDescription,
                  allowedLanguages,
                ),
              },
              variants: preparedVariants.map(
                ({ variant, variantImageKeys }) => ({
                  sku: variant.sku,
                  price: JSON.stringify(variant.price ?? {}),
                  importOffer:
                    Number(variant.salePrice?.[product.currency || "USD"]) ||
                    undefined,
                  stock: variant.stock,
                  soldIndividually: variant.soldIndividually === true,
                  attributes:
                    stringifyEnabledLocalized(
                      variant.attributes || {},
                      allowedLanguages,
                    ) ?? "{}",
                  imageKeys: variantImageKeys,
                  isActive: true,
                  externalLink: officialVariantExternalLink(
                    variant.externalLink,
                  ),
                }),
              ),
              tagSlugs,
            },
            shippingTemplateId,
          );

          if (!result.success && result.code === "SLUG_EXISTS") {
            await deleteAdminImages(uploadedPaths);
            uploadedPaths.length = 0;
            existingSlugs.add(productSlug);
            if (updateExisting) {
              const updated = await updateExistingProductImport({
                slug: productSlug,
                product,
                allowedLanguages,
                galleryImages,
                detailImages,
                variantImages,
                validTagSlugs,
                overwriteStock,
              });
              uploadedPaths.push(...updated.uploadedPaths);
              updatedCount++;
            } else {
              const filled = await fillExistingProductImportLanguages({
                slug: productSlug,
                product,
                allowedLanguages,
                imageFiles: [
                  ...galleryImages,
                  ...detailImages,
                  ...variantImages,
                ],
              });
              uploadedPaths.push(...filled.uploadedPaths);
              if (filled.changed) updatedCount++;
              else skippedCount++;
            }
            onProgress(Math.round(((i + 1) / folders.length) * 100));
            continue;
          }
          if (!result.success) throw new Error(result.message);

          existingSlugs.add(productSlug);
          successCount++;
        } catch (productError) {
          console.error(`Product import failed [${folderName}]:`, productError);
          if (uploadedPaths.length > 0) {
            try {
              // A lost response can leave a committed product. Keep its images.
              if (!saveAttempted || !(await productSlugExists(productSlug))) {
                await deleteAdminImages(uploadedPaths);
              }
            } catch (lookupError) {
              console.error(
                "Could not confirm product image usage:",
                lookupError,
              );
            }
          }
          failedProducts.push(productFailureLabel(folderName, productError));
        }

        onProgress(Math.round(((i + 1) / folders.length) * 100));
      }

      if (failedProducts.length > 0) {
        onMessage(
          t("system.import.batchCompleteMixed", {
            success: successCount,
            updated: updatedCount,
            skipped: skippedCount,
            failed: failedProducts.length,
            names: failedProducts.join(", "),
          }),
          importSeverity(successCount + updatedCount, failedProducts.length),
        );
      } else if (skippedCount > 0 || updatedCount > 0) {
        onMessage(
          t("system.import.batchCompleteSkipped", {
            success: successCount,
            updated: updatedCount,
            skipped: skippedCount,
          }),
          importSeverity(successCount + updatedCount, failedProducts.length),
        );
      } else {
        onMessage(
          successCount
            ? t("system.import.batchSuccess", { success: successCount })
            : t("system.import.noDataJson"),
          successCount ? "success" : "warning",
        );
      }
      if (successCount > 0 || updatedCount > 0) {
        await revalidateStorefront("products");
      }
      setBatchFiles(null);
    } catch (error) {
      console.error("Product batch import failed:", error);
      onMessage(
        t("system.import.batchFailed", {
          error:
            error instanceof Error ? error.message : t("common.pleaseRetry"),
          partial:
            successCount > 0
              ? t("system.import.batchPartialSuccess", {
                  success: successCount,
                })
              : "",
        }),
        "error",
      );
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={batchFiles}
      onFolderSelect={setBatchFiles}
      onImport={handleBatchImport}
      loading={loading}
      folderLabel={t("system.import.folders.products")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.products")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      showOverwriteStock
      overwriteStock={overwriteStock}
      onOverwriteStockChange={setOverwriteStock}
      statusText={
        batchFiles
          ? formatImportSelectionStatus(t, "products", selectedCount)
          : undefined
      }
    />
  );
}
