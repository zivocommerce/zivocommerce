"use client";
import { type ReportImport } from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  buildSiteImportEntries,
  type SiteImportFields,
} from "@/lib/admin/siteSettingsImport";
import { useAllowedImportLanguages } from "@/lib/i18n/useAllowedImportLanguages";
import FolderImportControls from "./FolderImportControls";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  discardOfficialImages,
  uploadOfficialImage,
} from "@/lib/admin/officialImageUpload";
import {
  OfficialImageCommitError,
  appendContentHash,
  shortFileContentHash,
} from "@/utils/officialImportHelpers";
import { saveSiteSettings } from "@/lib/admin/saveSiteSettings";
import { saveGen3EmailSettings } from "@/lib/admin/gen3EmailSettings";
import { EMAIL_MODULE_CONFIG_KEYS } from "@/config/emailModule";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface SiteSettingsImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type SiteSettingsImportData = {
  site?: SiteImportFields;
  assets?: {
    logo?: string;
    logoWhite?: string;
    favicon?: string;
  };
  email?: {
    smtpHost?: string;
    smtpPort?: string;
    smtpUsername?: string;
    smtpPassword?: string;
    /** When true, enables IMAP inbox polling (uses SMTP username/password). */
    imapEnabled?: boolean;
    imapHost?: string;
    imapPort?: string;
  };
};

function buildImageMap(files: File[]): Map<string, File> {
  const map = new Map<string, File>();
  for (const file of files) {
    if (file.name.match(/\.(jpg|jpeg|png|webp|ico|svg)$/i)) {
      map.set(file.name, file);
    }
  }
  return map;
}

async function uploadSiteAsset(file: File): Promise<string> {
  const fileName = appendContentHash(
    file.name,
    await shortFileContentHash(file),
  );
  return uploadOfficialImage(file, `zivo-gallery/storefrontsite/${fileName}`);
}

export default function SiteSettingsImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: SiteSettingsImportSectionProps) {
  const t = useTranslations("admin");
  const allowedLanguages = useAllowedImportLanguages();
  const [settingsFolder, setSettingsFolder] = useState<FileList | null>(null);
  const selectedCount = useOfficialImportSelectionCount(
    settingsFolder,
    "singlePack",
  );

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      let data: SiteSettingsImportData;
      let imageMap = new Map<string, File>();

      if (!settingsFolder || settingsFolder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(
        settingsFolder,
        "site-settings",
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

      for (const file of Array.from(settingsFolder)) {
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

      data = JSON.parse(await jsonFile.text());
      imageMap = buildImageMap(imageFiles);

      const tasks: Array<{ label: string; run: () => Promise<void> }> = [];

      const resolveAssetPath = async (
        filename: string,
        uploaded: string[],
      ): Promise<string> => {
        const imageName = filename?.trim();
        const file = imageMap.get(imageName);
        if (!file) {
          throw new Error(
            t("system.import.validation.imageNotFound", {
              key: "site",
              imageName,
            }),
          );
        }
        try {
          const path = await uploadSiteAsset(file);
          uploaded.push(path);
          return path;
        } catch (error) {
          if (error instanceof OfficialImageCommitError) {
            throw new Error(
              t("system.import.validation.imageNotConfirmed", {
                name: "site",
                image: error.imageName,
              }),
            );
          }
          throw error;
        }
      };

      tasks.push({
        label: t("system.version.importSections.brandAssets"),
        run: async () => {
          const uploaded: string[] = [];
          let configsStarted = false;
          try {
            const entries = await buildSiteImportEntries(
              data.site,
              data.assets,
              allowedLanguages,
              (filename) => resolveAssetPath(filename, uploaded),
            );
            if (!entries.length) return;
            configsStarted = true;
            await saveSiteSettings(entries, uploaded);
          } catch (error) {
            if (!configsStarted) await discardOfficialImages(uploaded);
            throw error;
          }
        },
      });

      if (data.email) {
        tasks.push({
          label: t("system.version.importSections.emailConfig"),
          run: async () => {
            const emailTasks = [
              {
                key: EMAIL_MODULE_CONFIG_KEYS.imapEnabled,
                value: data.email?.imapEnabled === true ? "true" : "false",
              },
            ];
            await saveGen3EmailSettings(emailTasks);
          },
        });
      }

      for (let i = 0; i < tasks.length; i++) {
        await tasks[i].run();
        onProgress(Math.round(((i + 1) / tasks.length) * 100));
      }

      onMessage(t("system.import.siteSettingsSuccess"), "success");
      setSettingsFolder(null);
    } catch (error) {
      console.error("Site settings import failed:", error);
      onMessage(
        t("system.import.importFailed", {
          error:
            error instanceof Error ? error.message : t("common.pleaseRetry"),
        }),
        "error",
      );
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={settingsFolder}
      onFolderSelect={setSettingsFolder}
      onImport={handleImport}
      loading={loading}
      folderLabel={t("system.import.folders.siteSettings")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.siteSettings")}
      confirmMode="overwrite"
      statusText={
        settingsFolder
          ? formatImportSelectionStatus(t, "siteSettings", selectedCount)
          : undefined
      }
    />
  );
}
