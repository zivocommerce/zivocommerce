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
  getAdminTaxonomy,
  listAdminTaxonomy,
  saveAdminCategory,
} from "@/lib/admin/gen3Taxonomy";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import { OfficialImageCommitError } from "@/utils/officialImportHelpers";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface CategoryImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type CategoryData = {
  slug?: string;
  name?: Record<string, string>;
  description?: Record<string, string>;
  image?: string;
  parentSlug?: string;
  sortOrder?: number;
  isActive?: boolean;
  returnPolicy?: string;
  seoTitle?: Record<string, string>;
  seoDescription?: Record<string, string>;
};

function buildImageMap(files: File[]): Map<string, File> {
  const map = new Map<string, File>();
  for (const file of files) {
    if (file.name.match(/\.(jpg|jpeg|png|webp|svg)$/i)) {
      map.set(file.name, file);
    }
  }
  return map;
}

export default function CategoryImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: CategoryImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [categoryFolder, setCategoryFolder] = useState<FileList | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const selectedCount = useOfficialImportSelectionCount(
    categoryFolder,
    "jsonArray",
  );

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      if (!categoryFolder || categoryFolder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(
        categoryFolder,
        "categories",
      );
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      let jsonFile: File | undefined;
      const imageFiles: File[] = [];

      for (const file of Array.from(categoryFolder)) {
        if (file.name === "data.json") {
          jsonFile = file;
        } else if (
          file.webkitRelativePath.includes("/img/") ||
          file.webkitRelativePath.includes("\\img\\")
        ) {
          imageFiles.push(file);
        }
      }

      if (!jsonFile) {
        onMessage(t("system.import.noDataJson"), "warning");
        return;
      }

      const categories: CategoryData[] = JSON.parse(await jsonFile.text());
      if (!Array.isArray(categories)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }
      const imageMap = buildImageMap(imageFiles);

      const existing = await listAdminTaxonomy("categories");
      const existingBySlug = new Map(existing.map((item) => [item.slug, item]));

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const failed: string[] = [];

      for (let i = 0; i < categories.length; i++) {
        const category = categories[i];
        const slug = category.slug?.trim();
        let uploadedImage: string | undefined;

        try {
          if (!slug) {
            skipped++;
            onProgress(Math.round(((i + 1) / categories.length) * 100));
            continue;
          }

          const current = existingBySlug.get(slug);
          if (current) {
            if (updateExisting) {
              const overlaid = overlayLocalizedFields(
                current,
                category,
                ["name", "description", "seoTitle", "seoDescription"],
                allowedLanguages,
              );
              if (!overlaid.values.name) {
                skipped++;
                onProgress(Math.round(((i + 1) / categories.length) * 100));
                continue;
              }
              let imageKey = current.imageKey ?? undefined;
              const imageName = category.image?.trim();
              if (imageName) {
                const imageFile = imageMap.get(imageName);
                if (!imageFile) {
                  failed.push(
                    t("system.import.validation.imageNotFound", {
                      key: slug,
                      imageName,
                    }),
                  );
                  onProgress(Math.round(((i + 1) / categories.length) * 100));
                  continue;
                }
                try {
                  uploadedImage = await uploadAdminImage(
                    imageFile,
                    "zivo-gallery/groups",
                  );
                } catch (error) {
                  console.error("Category image upload failed:", error);
                  throw new OfficialImageCommitError(imageName);
                }
                imageKey = uploadedImage;
              }
              await saveAdminCategory(
                {
                  name: stringifyLocalizedRecord(overlaid.values.name) ?? "",
                  slug,
                  description: stringifyLocalizedRecord(
                    overlaid.values.description,
                  ),
                  parentSlug:
                    category.parentSlug?.trim() ||
                    current.parentSlug ||
                    undefined,
                  imageKey,
                  sortOrder: category.sortOrder ?? current.sortOrder,
                  isActive: category.isActive ?? current.isActive,
                  returnPolicy:
                    category.returnPolicy === "NOT_RETURNABLE"
                      ? "NOT_RETURNABLE"
                      : current.returnPolicy,
                  seoTitle: stringifyLocalizedRecord(overlaid.values.seoTitle),
                  seoDescription: stringifyLocalizedRecord(
                    overlaid.values.seoDescription,
                  ),
                },
                true,
              );
              uploadedImage = undefined;
              updated++;
              onProgress(Math.round(((i + 1) / categories.length) * 100));
              continue;
            }
            const filled = fillMissingLocalizedFields(
              current,
              category,
              ["name", "description", "seoTitle", "seoDescription"],
              allowedLanguages,
            );
            if (!filled.changed || !filled.values.name) {
              skipped++;
              onProgress(Math.round(((i + 1) / categories.length) * 100));
              continue;
            }
            await saveAdminCategory(
              {
                name: stringifyLocalizedRecord(filled.values.name) ?? "",
                slug,
                description: stringifyLocalizedRecord(
                  filled.values.description,
                ),
                parentSlug: current.parentSlug ?? undefined,
                imageKey: current.imageKey ?? undefined,
                sortOrder: current.sortOrder,
                isActive: current.isActive,
                returnPolicy: current.returnPolicy,
                seoTitle: stringifyLocalizedRecord(filled.values.seoTitle),
                seoDescription: stringifyLocalizedRecord(
                  filled.values.seoDescription,
                ),
              },
              true,
            );
            updated++;
            onProgress(Math.round(((i + 1) / categories.length) * 100));
            continue;
          }

          const categoryName = stringifyEnabledLocalized(
            category.name,
            allowedLanguages,
          );
          if (!categoryName) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", { name: slug }),
            );
          }

          let imageKey: string | undefined;
          const imageName = category.image?.trim();
          if (imageName) {
            const imageFile = imageMap.get(imageName);
            if (!imageFile) {
              failed.push(
                t("system.import.validation.imageNotFound", {
                  key: slug,
                  imageName,
                }),
              );
              onProgress(Math.round(((i + 1) / categories.length) * 100));
              continue;
            }
            try {
              uploadedImage = await uploadAdminImage(
                imageFile,
                "zivo-gallery/groups",
              );
            } catch (error) {
              console.error("Category image upload failed:", error);
              throw new OfficialImageCommitError(imageName);
            }
            imageKey = uploadedImage;
          }

          await saveAdminCategory({
            name: categoryName,
            slug,
            description: stringifyEnabledLocalized(
              category.description,
              allowedLanguages,
            ),
            parentSlug: category.parentSlug?.trim() || undefined,
            imageKey,
            sortOrder: category.sortOrder ?? 0,
            isActive: category.isActive ?? true,
            returnPolicy:
              category.returnPolicy === "NOT_RETURNABLE"
                ? "NOT_RETURNABLE"
                : undefined,
            seoTitle: stringifyEnabledLocalized(
              category.seoTitle,
              allowedLanguages,
            ),
            seoDescription: stringifyEnabledLocalized(
              category.seoDescription,
              allowedLanguages,
            ),
          });

          uploadedImage = undefined;
          existingBySlug.set(slug, {
            slug,
            name: category.name ?? {},
            description: category.description ?? null,
            fullPath: slug,
            parentSlug: category.parentSlug?.trim() || null,
            imageKey: imageKey ?? null,
            sortOrder: category.sortOrder ?? 0,
            isActive: category.isActive ?? true,
            returnPolicy:
              category.returnPolicy === "NOT_RETURNABLE"
                ? "NOT_RETURNABLE"
                : "STANDARD",
            seoTitle: category.seoTitle ?? null,
            seoDescription: category.seoDescription ?? null,
          });
          imported++;
        } catch (categoryError) {
          console.error(`Category import failed [${slug}]:`, categoryError);
          if (slug && uploadedImage) {
            try {
              const current = await getAdminTaxonomy("categories", slug);
              if (current?.imageKey === uploadedImage) {
                existingBySlug.set(slug, current);
                imported++;
                onProgress(Math.round(((i + 1) / categories.length) * 100));
                continue;
              }
              await deleteAdminImages([uploadedImage]);
            } catch (lookupError) {
              console.error(
                "Could not confirm category image usage:",
                lookupError,
              );
            }
          }
          const label = slug || t("system.import.itemIndex", { index: i + 1 });
          failed.push(
            categoryError instanceof OfficialImageCommitError
              ? t("system.import.validation.imageNotConfirmed", {
                  name: label,
                  image: categoryError.imageName,
                })
              : label,
          );
        }

        onProgress(Math.round(((i + 1) / categories.length) * 100));
      }

      if (failed.length > 0) {
        onMessage(
          t("system.import.partialComplete", {
            imported: imported + updated,
            skipped,
            failed: failed.length,
            names: failed.join(", "),
            reason: t("system.import.reasons.slugExists"),
          }),
          importSeverity(imported + updated, failed.length),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, "categories", {
            imported,
            skipped,
            updated,
          }),
          importSeverity(imported + updated, failed.length),
        );
      }

      if (imported > 0 || updated > 0) {
        await revalidateStorefront("categories");
      }

      setCategoryFolder(null);
    } catch (error) {
      console.error("Category import failed:", error);
      onMessage(
        `${t("system.import.importFailed", { error: error instanceof Error ? error.message : t("common.pleaseRetry") })}`,
        "error",
      );
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={categoryFolder}
      onFolderSelect={setCategoryFolder}
      onImport={handleImport}
      loading={loading}
      folderLabel={t("system.import.folders.categories")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.categories")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        categoryFolder
          ? formatImportSelectionStatus(t, "categories", selectedCount)
          : undefined
      }
    />
  );
}
