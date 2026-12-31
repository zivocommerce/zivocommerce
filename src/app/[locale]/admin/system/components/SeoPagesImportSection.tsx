"use client";
import { type ReportImport } from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { omitDisabledLanguageKeys } from "@/lib/i18n/enabledImportLanguages";
import { useAllowedImportLanguages } from "@/lib/i18n/useAllowedImportLanguages";
import FolderImportControls from "./FolderImportControls";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import {
  SEO_CONFIG_KEYS,
  SEO_PAGE_KEYS,
  parseSeoPageOverrides,
  serializeSeoPageOverrides,
  type SeoPageOverrides,
} from "@/config/seoPages";
import { saveGen3StorefrontConfig } from "@/lib/admin/gen3StorefrontConfig";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface SeoPagesImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type SeoPagesImportData = {
  pages?: SeoPageOverrides;
};

function extractPagesPayload(data: SeoPagesImportData): unknown {
  if (data.pages && typeof data.pages === "object") {
    return data.pages;
  }
  return {};
}

export default function SeoPagesImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: SeoPagesImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [folder, setFolder] = useState<FileList | null>(null);
  const selectedCount = useOfficialImportSelectionCount(folder, "seoPages");

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      if (!folder || folder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(folder, "seo-pages");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      let jsonFile: File | undefined;
      for (const file of Array.from(folder)) {
        if (file.name === "data.json") {
          jsonFile = file;
          break;
        }
      }

      if (!jsonFile) {
        onMessage(t("system.import.noDataJson"), "warning");
        return;
      }

      onProgress(20);
      const raw = JSON.parse(await jsonFile.text()) as SeoPagesImportData;
      const parsed = parseSeoPageOverrides(
        JSON.stringify(extractPagesPayload(raw)),
      );
      const overrides: SeoPageOverrides = {};
      for (const key of SEO_PAGE_KEYS) {
        const byLang = omitDisabledLanguageKeys(parsed[key], allowedLanguages);
        if (byLang) overrides[key] = byLang;
      }

      const pageCount = SEO_PAGE_KEYS.filter((key) => overrides[key]).length;
      if (pageCount === 0) {
        onMessage(t("system.import.seoPagesEmpty"), "warning");
        return;
      }

      onProgress(60);
      const value = serializeSeoPageOverrides(overrides);
      await saveGen3StorefrontConfig({
        key: SEO_CONFIG_KEYS.pages,
        value,
        description:
          "Storefront page SEO title/description overrides by locale",
        category: "seo",
      });

      onProgress(90);
      await revalidateStorefront("site");
      onProgress(100);
      onMessage(
        t("system.import.seoPagesSuccess", { count: pageCount }),
        "success",
      );
      setFolder(null);
    } catch (error) {
      console.error(error);
      onMessage(
        t("system.import.importFailed", {
          error: error instanceof Error ? error.message : String(error),
        }),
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
      folderLabel={t("system.import.folders.seoPages")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.seoPages")}
      confirmMode="overwrite"
      statusText={
        folder
          ? selectedCount == null
            ? t("system.import.countingSelection")
            : t("system.import.seoPagesSelected", { count: selectedCount })
          : undefined
      }
    />
  );
}
