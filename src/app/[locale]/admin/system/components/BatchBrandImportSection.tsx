"use client";
import {
  formatAdminImportMessage,
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { stringifyEnabledLocalized } from "@/lib/i18n/enabledImportLanguages";
import {
  fillMissingLocalizedFields,
  overlayLocalizedFields,
  stringifyLocalizedRecord,
} from "@/lib/i18n/mergeMissingImportLanguages";
import { useAllowedImportLanguages } from "@/lib/i18n/useAllowedImportLanguages";
import FolderImportControls from "./FolderImportControls";
import {
  addAdminBrandGroups,
  getAdminBrandGroupIds,
  getAdminTaxonomy,
  listAdminTaxonomy,
  saveAdminBrand,
} from "@/lib/admin/gen3Taxonomy";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

import { buildSlugSet, getBrandCategoryKey } from "@/utils/testImportDedup";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  isOfficialPackSidecarFile,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";
import {
  BrandCategoryLinkError,
  OfficialImageCommitError,
  OfficialImagesMissingError,
  findBrandLogoFile,
  readBrandCategoryNames,
} from "@/utils/officialImportHelpers";

interface BatchBrandImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

export default function BatchBrandImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: BatchBrandImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [brandFolder, setBrandFolder] = useState<FileList | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const selectedCount = useOfficialImportSelectionCount(
    brandFolder,
    "brandFolders",
  );

  const handleBatchImportBrands = async () => {
    if (!brandFolder || brandFolder.length === 0) {
      onMessage(t("system.import.selectFolder"), "warning");
      return;
    }

    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    let successCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const failedBrands: string[] = [];

    try {
      const packCheck = await validateOfficialPack(brandFolder, "brandsData");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      const brandMap = new Map<string, { json?: File; images: File[] }>();

      for (let i = 0; i < brandFolder.length; i++) {
        const file = brandFolder[i];
        if (isOfficialPackSidecarFile(file)) continue;
        const pathParts = file.webkitRelativePath.split("/");

        if (pathParts.length < 2) continue;

        const brandSlug = pathParts[1];

        // Skip hidden files and non-directory entries
        if (brandSlug.startsWith(".")) continue;
        if (brandSlug === "official-pack.json") continue;

        if (!brandMap.has(brandSlug)) {
          brandMap.set(brandSlug, { images: [] });
        }

        const brandData = brandMap.get(brandSlug)!;

        if (file.name === "data.json") {
          brandData.json = file;
        } else if (file.name.match(/\.(jpg|jpeg|png|webp|svg)$/i)) {
          brandData.images.push(file);
        }
      }

      const brands = Array.from(brandMap.entries());

      const [existingBrands, existingCategories] = await Promise.all([
        listAdminTaxonomy("brands"),
        listAdminTaxonomy("brandGroups"),
      ]);
      const existingBySlug = new Map(
        existingBrands.map((item) => [item.slug, item]),
      );
      const existingSlugs = buildSlugSet(existingBrands);
      const categoryIdByName = new Map<string, string>();
      for (const category of existingCategories) {
        const key = getBrandCategoryKey(category.name);
        if (key && !categoryIdByName.has(key)) {
          categoryIdByName.set(key, category.id);
        }
      }

      for (let i = 0; i < brands.length; i++) {
        const [brandSlug, { json, images }] = brands[i];
        let uploadedLogo: string | undefined;
        let slug = brandSlug;

        try {
          if (!json) {
            throw new Error(t("system.import.noDataJson"));
          }

          const text = await json.text();
          const brandData = JSON.parse(text);
          slug = String(brandData.slug || brandSlug).trim();

          if (!slug) {
            skippedCount++;
            onProgress(Math.round(((i + 1) / brands.length) * 100));
            continue;
          }

          const categoryNames = readBrandCategoryNames(brandData.categoryNames);
          if (categoryNames.invalid) {
            throw new BrandCategoryLinkError("", "invalid");
          }
          const groupIds = categoryNames.names.map((categoryName) => {
            const id = categoryIdByName.get(categoryName);
            if (!id) throw new BrandCategoryLinkError(categoryName, "notFound");
            return id;
          });

          if (existingSlugs.has(slug)) {
            await addAdminBrandGroups(slug, groupIds);
            const current =
              existingBySlug.get(slug) ??
              (await getAdminTaxonomy("brands", slug));
            if (!current) {
              skippedCount++;
              onProgress(Math.round(((i + 1) / brands.length) * 100));
              continue;
            }
            const localized = updateExisting
              ? overlayLocalizedFields(
                  current,
                  brandData,
                  ["name", "description", "seoTitle", "seoDescription"],
                  allowedLanguages,
                )
              : fillMissingLocalizedFields(
                  current,
                  brandData,
                  ["name", "description", "seoTitle", "seoDescription"],
                  allowedLanguages,
                );
            const logoPick = findBrandLogoFile(images, brandData.logo, slug);
            if (logoPick.missingName) {
              throw new OfficialImagesMissingError([logoPick.missingName]);
            }
            if (!localized.values.name) {
              skippedCount++;
              onProgress(Math.round(((i + 1) / brands.length) * 100));
              continue;
            }
            if (!updateExisting && !localized.changed && !logoPick.file) {
              skippedCount++;
              onProgress(Math.round(((i + 1) / brands.length) * 100));
              continue;
            }

            let nextLogo = current.logo;
            if (logoPick.file) {
              try {
                uploadedLogo = await uploadAdminImage(
                  logoPick.file,
                  "zivo-gallery/makers",
                );
              } catch (error) {
                console.error("Brand logo upload failed:", error);
                throw new OfficialImageCommitError(logoPick.file.name);
              }
              nextLogo = uploadedLogo;
            }

            const currentGroupIds = await getAdminBrandGroupIds(slug);
            await saveAdminBrand(
              {
                name: stringifyLocalizedRecord(localized.values.name) ?? "",
                slug,
                logo: nextLogo,
                description: stringifyLocalizedRecord(
                  localized.values.description,
                ),
                website: updateExisting
                  ? brandData.website || current.website
                  : current.website,
                sortOrder: updateExisting
                  ? (brandData.sortOrder ?? current.sortOrder)
                  : current.sortOrder,
                isActive: updateExisting
                  ? brandData.isActive !== false
                  : current.isActive,
                seoTitle: stringifyLocalizedRecord(localized.values.seoTitle),
                seoDescription: stringifyLocalizedRecord(
                  localized.values.seoDescription,
                ),
              },
              currentGroupIds,
              true,
            );
            const previousLogo = current.logo;
            uploadedLogo = undefined;
            if (previousLogo && nextLogo && previousLogo !== nextLogo) {
              await deleteAdminImages([previousLogo]);
            }
            existingBySlug.set(slug, { ...current, logo: nextLogo });
            updatedCount++;
            onProgress(Math.round(((i + 1) / brands.length) * 100));
            continue;
          }

          const brandName = stringifyEnabledLocalized(
            brandData.name,
            allowedLanguages,
          );
          if (!brandName) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", { name: slug }),
            );
          }

          const logoPick = findBrandLogoFile(images, brandData.logo, slug);
          if (logoPick.missingName) {
            throw new OfficialImagesMissingError([logoPick.missingName]);
          }
          if (logoPick.file) {
            const logo = logoPick.file;
            try {
              uploadedLogo = await uploadAdminImage(
                logo,
                "zivo-gallery/makers",
              );
            } catch (error) {
              console.error("Brand logo upload failed:", error);
              throw new OfficialImageCommitError(logo.name);
            }
          }

          try {
            await saveAdminBrand(
              {
                name: brandName,
                slug,
                logo: uploadedLogo,
                description: stringifyEnabledLocalized(
                  brandData.description,
                  allowedLanguages,
                ),
                website: brandData.website || undefined,
                sortOrder: brandData.sortOrder || 0,
                isActive: brandData.isActive !== false,
                seoTitle: stringifyEnabledLocalized(
                  brandData.seoTitle,
                  allowedLanguages,
                ),
                seoDescription: stringifyEnabledLocalized(
                  brandData.seoDescription,
                  allowedLanguages,
                ),
              },
              groupIds,
            );
          } catch (error) {
            if (
              !error ||
              typeof error !== "object" ||
              !("code" in error) ||
              error.code !== "23505"
            )
              throw error;
            // A simultaneous import may have created the brand after listing.
            await addAdminBrandGroups(slug, groupIds);
            if (uploadedLogo) await deleteAdminImages([uploadedLogo]);
            existingSlugs.add(slug);
            skippedCount++;
            onProgress(Math.round(((i + 1) / brands.length) * 100));
            continue;
          }

          uploadedLogo = undefined;
          existingSlugs.add(slug);
          successCount++;
        } catch (brandError) {
          console.error(`Brand import failed [${brandSlug}]:`, brandError);
          if (uploadedLogo) {
            try {
              const current = await getAdminTaxonomy("brands", slug);
              if (current?.logo === uploadedLogo) {
                existingSlugs.add(slug);
                successCount++;
                onProgress(Math.round(((i + 1) / brands.length) * 100));
                continue;
              }
              await deleteAdminImages([uploadedLogo]);
            } catch (lookupError) {
              console.error("Could not confirm brand logo usage:", lookupError);
            }
          }
          const label =
            brandError instanceof OfficialImageCommitError
              ? t("system.import.validation.imageNotConfirmed", {
                  name: brandSlug,
                  image: brandError.imageName,
                })
              : brandError instanceof OfficialImagesMissingError
                ? t("system.import.validation.imageNotFound", {
                    key: brandSlug,
                    imageName: brandError.images.join(", "),
                  })
                : brandError instanceof BrandCategoryLinkError
                  ? brandError.reason === "invalid"
                    ? t("system.import.brandCategoryNamesInvalid", { slug })
                    : t("system.import.brandCategoryNotFound", {
                        slug,
                        name: brandError.categoryName,
                      })
                  : brandSlug;
          failedBrands.push(label);
        }

        onProgress(Math.round(((i + 1) / brands.length) * 100));
      }

      if (failedBrands.length > 0) {
        onMessage(
          t("system.import.partialComplete", {
            imported: successCount + updatedCount,
            skipped: skippedCount,
            failed: failedBrands.length,
            names: failedBrands.join(", "),
            reason: t("system.import.reasons.slugExists"),
          }),
          importSeverity(successCount + updatedCount, failedBrands.length),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, "brands", {
            imported: successCount,
            skipped: skippedCount,
            updated: updatedCount,
          }),
          importSeverity(successCount + updatedCount, failedBrands.length),
        );
      }
      if (successCount > 0 || skippedCount > 0 || updatedCount > 0) {
        await revalidateStorefront("brands");
      }
      setBrandFolder(null);
    } catch (error) {
      console.error("Brand batch import failed:", error);
      onMessage(
        t("system.import.importFailed", {
          error:
            error instanceof Error ? error.message : t("common.pleaseRetry"),
        }) +
          (successCount > 0
            ? t("system.import.batchPartialSuccessBrands", {
                success: successCount,
              })
            : ""),
        "error",
      );
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={brandFolder}
      onFolderSelect={setBrandFolder}
      onImport={handleBatchImportBrands}
      loading={loading}
      folderLabel={t("system.import.folders.brands")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.brands")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        brandFolder
          ? formatImportSelectionStatus(t, "brands", selectedCount)
          : undefined
      }
    />
  );
}
