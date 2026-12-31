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
import { listAdminTaxonomy, saveAdminTag } from "@/lib/admin/gen3Taxonomy";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import FolderImportControls from "./FolderImportControls";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface TagImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type TagData = {
  slug?: string;
  name?: Record<string, string>;
  description?: Record<string, string>;
  color?: string;
  sortOrder?: number;
  isActive?: boolean;
  seoTitle?: Record<string, string>;
  seoDescription?: Record<string, string>;
};

export default function TagImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: TagImportSectionProps) {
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

      const packCheck = await validateOfficialPack(folder, "tags");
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

      const items: TagData[] = JSON.parse(await jsonEntry.text());
      if (!Array.isArray(items)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }

      const existing = await listAdminTaxonomy("tags");
      const existingBySlug = new Map(existing.map((item) => [item.slug, item]));

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const failed: string[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const slug = item.slug?.trim();

        try {
          if (!slug) {
            skipped++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          const current = existingBySlug.get(slug);
          if (current) {
            if (updateExisting) {
              const overlaid = overlayLocalizedFields(
                current,
                item,
                ["name", "description", "seoTitle", "seoDescription"],
                allowedLanguages,
              );
              if (!overlaid.values.name) {
                skipped++;
                onProgress(Math.round(((i + 1) / items.length) * 100));
                continue;
              }
              await saveAdminTag(
                {
                  name: stringifyLocalizedRecord(overlaid.values.name) ?? "",
                  slug,
                  description: stringifyLocalizedRecord(
                    overlaid.values.description,
                  ),
                  color: item.color || current.color,
                  sortOrder: item.sortOrder ?? current.sortOrder,
                  isActive: item.isActive ?? current.isActive,
                  seoTitle: stringifyLocalizedRecord(overlaid.values.seoTitle),
                  seoDescription: stringifyLocalizedRecord(
                    overlaid.values.seoDescription,
                  ),
                },
                true,
              );
              updated++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
            const filled = fillMissingLocalizedFields(
              current,
              item,
              ["name", "description", "seoTitle", "seoDescription"],
              allowedLanguages,
            );
            if (!filled.changed || !filled.values.name) {
              skipped++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
            await saveAdminTag(
              {
                name: stringifyLocalizedRecord(filled.values.name) ?? "",
                slug,
                description: stringifyLocalizedRecord(
                  filled.values.description,
                ),
                color: current.color,
                sortOrder: current.sortOrder,
                isActive: current.isActive,
                seoTitle: stringifyLocalizedRecord(filled.values.seoTitle),
                seoDescription: stringifyLocalizedRecord(
                  filled.values.seoDescription,
                ),
              },
              true,
            );
            updated++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          const tagName = stringifyEnabledLocalized(
            item.name,
            allowedLanguages,
          );
          if (!tagName) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", { name: slug }),
            );
          }

          await saveAdminTag({
            name: tagName,
            slug,
            description: stringifyEnabledLocalized(
              item.description,
              allowedLanguages,
            ),
            color: item.color || undefined,
            sortOrder: item.sortOrder ?? 0,
            isActive: item.isActive ?? true,
            seoTitle: stringifyEnabledLocalized(
              item.seoTitle,
              allowedLanguages,
            ),
            seoDescription: stringifyEnabledLocalized(
              item.seoDescription,
              allowedLanguages,
            ),
          });

          existingBySlug.set(slug, {
            slug,
            name: item.name ?? {},
            description: item.description ?? null,
            color: item.color || null,
            sortOrder: item.sortOrder ?? 0,
            isActive: item.isActive ?? true,
            seoTitle: item.seoTitle ?? null,
            seoDescription: item.seoDescription ?? null,
          });
          imported++;
        } catch (itemError) {
          console.error(`Tag import failed [${slug}]:`, itemError);
          failed.push(slug || t("system.import.itemIndex", { index: i + 1 }));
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
            reason: t("system.import.reasons.slugExists"),
          }),
          importSeverity(imported + updated, failed.length),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, "tags", { imported, skipped, updated }),
          importSeverity(imported + updated, failed.length),
        );
      }

      if (imported > 0 || updated > 0) {
        await revalidateStorefront("tags");
      }

      setFolder(null);
    } catch (error) {
      console.error("Tag import failed:", error);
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
      folderLabel={t("system.import.folders.tags")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.tags")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "tags", selectedCount)
          : undefined
      }
    />
  );
}
