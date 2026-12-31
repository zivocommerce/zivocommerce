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
  listAdminBlogCategories,
  saveAdminBlogCategory,
} from "@/lib/admin/gen3Blog";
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

interface BlogCategoryImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type BlogCategoryData = {
  slug?: string;
  fullPath?: string;
  name?: Record<string, string>;
  description?: Record<string, string>;
  image?: string;
  sortOrder?: number;
  isActive?: boolean;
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

export default function BlogCategoryImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: BlogCategoryImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [folder, setFolder] = useState<FileList | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const selectedCount = useOfficialImportSelectionCount(folder, "jsonArray");

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      if (!folder || folder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(folder, "blogCategories");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      let dataJson: File | undefined;
      const imgs: File[] = [];

      for (const file of Array.from(folder)) {
        if (file.name === "data.json") {
          dataJson = file;
        } else if (
          file.webkitRelativePath.includes("/img/") ||
          file.webkitRelativePath.includes("\\img\\")
        ) {
          imgs.push(file);
        }
      }

      if (!dataJson) {
        onMessage(t("system.import.noDataJson"), "warning");
        return;
      }

      const categories: BlogCategoryData[] = JSON.parse(await dataJson.text());
      if (!Array.isArray(categories)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }
      const imageMap = buildImageMap(imgs);

      const existing = await listAdminBlogCategories();
      const existingBySlug = new Map(
        (existing || []).map((item) => [item.slug, item]),
      );
      const seenSlugs = new Set(existingBySlug.keys());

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

          if (seenSlugs.has(slug)) {
            const current = existingBySlug.get(slug);
            if (!current) {
              skipped++;
              onProgress(Math.round(((i + 1) / categories.length) * 100));
              continue;
            }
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
              let imageKey = current.imageKey;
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
                    "zivo-gallery/notegroups",
                  );
                } catch (error) {
                  console.error("Blog category image upload failed:", error);
                  throw new OfficialImageCommitError(imageName);
                }
                imageKey = uploadedImage;
              }
              await saveAdminBlogCategory(
                {
                  name: stringifyLocalizedRecord(overlaid.values.name) ?? "",
                  slug,
                  fullPath: current.fullPath,
                  parentId: current.parentId,
                  description: stringifyLocalizedRecord(
                    overlaid.values.description,
                  ),
                  imageKey,
                  sortOrder: category.sortOrder ?? current.sortOrder,
                  isActive: category.isActive ?? current.isActive,
                  seoTitle: stringifyLocalizedRecord(overlaid.values.seoTitle),
                  seoDescription: stringifyLocalizedRecord(
                    overlaid.values.seoDescription,
                  ),
                },
                current.id,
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
            await saveAdminBlogCategory(
              {
                name: stringifyLocalizedRecord(filled.values.name) ?? "",
                slug,
                fullPath: current.fullPath,
                parentId: current.parentId,
                description: stringifyLocalizedRecord(
                  filled.values.description,
                ),
                imageKey: current.imageKey,
                sortOrder: current.sortOrder,
                isActive: current.isActive,
                seoTitle: stringifyLocalizedRecord(filled.values.seoTitle),
                seoDescription: stringifyLocalizedRecord(
                  filled.values.seoDescription,
                ),
              },
              current.id,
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

          const imageName = category.image?.trim();
          let imageKey: string | undefined;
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
                "zivo-gallery/notegroups",
              );
            } catch (error) {
              console.error("Blog category image upload failed:", error);
              throw new OfficialImageCommitError(imageName);
            }
            imageKey = uploadedImage;
          }

          await saveAdminBlogCategory({
            name: categoryName,
            slug,
            fullPath: category.fullPath?.trim() || `/blog/${slug}`,
            parentId: null,
            description:
              stringifyEnabledLocalized(
                category.description,
                allowedLanguages,
              ) ?? null,
            imageKey,
            sortOrder: category.sortOrder ?? 0,
            isActive: category.isActive ?? true,
            seoTitle:
              stringifyEnabledLocalized(category.seoTitle, allowedLanguages) ??
              null,
            seoDescription:
              stringifyEnabledLocalized(
                category.seoDescription,
                allowedLanguages,
              ) ?? null,
          });
          uploadedImage = undefined;

          seenSlugs.add(slug);
          imported++;
        } catch (categoryError) {
          console.error(
            `Blog category import failed [${slug}]:`,
            categoryError,
          );
          if (slug && uploadedImage) {
            try {
              const current = (await listAdminBlogCategories()).find(
                (item) => item.slug === slug,
              );
              if (current?.imageKey !== uploadedImage)
                await deleteAdminImages([uploadedImage]);
            } catch (lookupError) {
              console.error(
                "Could not confirm blog category image usage:",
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
          formatAdminImportMessage(t, "blogCategories", {
            imported,
            skipped,
            updated,
          }),
          importSeverity(imported + updated, failed.length),
        );
      }

      if (imported > 0 || updated > 0) {
        await revalidateStorefront("blog");
      }

      setFolder(null);
    } catch (error) {
      console.error("Blog category import failed:", error);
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
      folder={folder}
      onFolderSelect={setFolder}
      onImport={handleImport}
      loading={loading}
      folderLabel={t("system.import.folders.blogCategories")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.blogCategories")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "blogCategories", selectedCount)
          : undefined
      }
    />
  );
}
