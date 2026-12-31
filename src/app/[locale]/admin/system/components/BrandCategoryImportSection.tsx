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
  listAdminTaxonomy,
  saveAdminBrandGroup,
} from "@/lib/admin/gen3Taxonomy";
import { getBrandCategoryKey } from "@/utils/testImportDedup";

import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface BrandCategoryImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type BrandCategoryData = {
  name?: Record<string, string>;
  description?: Record<string, string>;
  sortOrder?: number;
  isActive?: boolean;
};

export default function BrandCategoryImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: BrandCategoryImportSectionProps) {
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

      const packCheck = await validateOfficialPack(folder, "brandCategories");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      const jsonEntry = Array.from(folder).find(
        (file) => file.name === "data.json",
      );
      if (!jsonEntry) {
        onMessage(t("system.import.noDataJson"), "warning");
        return;
      }

      const items: BrandCategoryData[] = JSON.parse(await jsonEntry.text());
      if (!Array.isArray(items)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }

      const existing = await listAdminTaxonomy("brandGroups");
      const existingByKey = new Map(
        existing
          .map((item) => [getBrandCategoryKey(item.name), item] as const)
          .filter(([key]) => Boolean(key)),
      );
      const seenKeys = new Set(existingByKey.keys());

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const failed: string[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const categoryName = stringifyEnabledLocalized(
          item.name,
          allowedLanguages,
        );
        const key = categoryName
          ? getBrandCategoryKey(JSON.parse(categoryName))
          : getBrandCategoryKey(item.name);

        try {
          if (!key) {
            skipped++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          if (seenKeys.has(key)) {
            const current = existingByKey.get(key);
            if (!current) {
              skipped++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
            if (updateExisting) {
              const overlaid = overlayLocalizedFields(
                current,
                item,
                ["name", "description"],
                allowedLanguages,
              );
              if (!overlaid.values.name) {
                skipped++;
                onProgress(Math.round(((i + 1) / items.length) * 100));
                continue;
              }
              await saveAdminBrandGroup(
                {
                  name: stringifyLocalizedRecord(overlaid.values.name) ?? "",
                  description: stringifyLocalizedRecord(
                    overlaid.values.description,
                  ),
                  sortOrder: item.sortOrder ?? current.sortOrder,
                  isActive: item.isActive ?? current.isActive,
                },
                current.id,
              );
              updated++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
            const filled = fillMissingLocalizedFields(
              current,
              item,
              ["name", "description"],
              allowedLanguages,
            );
            if (!filled.changed || !filled.values.name) {
              skipped++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
            await saveAdminBrandGroup(
              {
                name: stringifyLocalizedRecord(filled.values.name) ?? "",
                description: stringifyLocalizedRecord(
                  filled.values.description,
                ),
                sortOrder: current.sortOrder,
                isActive: current.isActive,
              },
              current.id,
            );
            updated++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          if (!categoryName) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", { name: key }),
            );
          }

          await saveAdminBrandGroup({
            name: categoryName,
            description: stringifyEnabledLocalized(
              item.description,
              allowedLanguages,
            ),
            sortOrder: item.sortOrder ?? 0,
            isActive: item.isActive ?? true,
          });

          seenKeys.add(key);
          imported++;
        } catch (itemError) {
          console.error(`Brand category import failed [${key}]:`, itemError);
          failed.push(key || t("system.import.itemIndex", { index: i + 1 }));
        }

        onProgress(Math.round(((i + 1) / items.length) * 100));
      }

      if (failed.length > 0) {
        onMessage(
          t("system.import.partialComplete", {
            imported: imported + updated,
            skipped,
            failed: failed.length,
            names: failed.join(", "),
            reason: t("system.import.reasons.alreadyExists"),
          }),
          importSeverity(imported + updated, failed.length),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, "brandCategories", {
            imported,
            skipped,
            updated,
          }),
          importSeverity(imported + updated, failed.length),
        );
      }

      setFolder(null);
    } catch (error) {
      console.error("Brand category import failed:", error);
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
      folderLabel={t("system.import.folders.brandCategories")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.brandCategories")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "brandCategories", selectedCount)
          : undefined
      }
    />
  );
}
