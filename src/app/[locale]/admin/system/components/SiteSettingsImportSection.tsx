"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { omitDisabledLanguageKeys } from "@/lib/i18n/enabledImportLanguages";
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
import type { UpsertSystemConfigInput } from "@/lib/admin/upsertSystemConfig";
import { saveSiteSettings } from "@/lib/admin/saveSiteSettings";
import {
  SITE_CONFIG_KEYS,
  getDefaultSiteSettings,
  serializeSiteLocalizedNames,
} from "@/config/siteSettings";
import { themeAssets } from "@/config/themeAssets";
import { saveGen3EmailSettings } from "@/lib/admin/gen3EmailSettings";
import { EMAIL_MODULE_CONFIG_KEYS } from "@/config/emailModule";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface SiteSettingsImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: (message: string) => void;
  onProgress: (progress: number) => void;
}

type SiteSettingsImportData = {
  site?: {
    name?: string;
    url?: string;
    tagline?: string;
    names?: Record<string, string>;
    emailFromName?: string;
    emailFromAddress?: string;
    cacheVersion?: string;
  };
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
    onMessage("");
    onProgress(0);

    try {
      let data: SiteSettingsImportData;
      let imageMap = new Map<string, File>();

      if (!settingsFolder || settingsFolder.length === 0) {
        onMessage(t("system.import.selectFolder"));
        return;
      }

      const packCheck = await validateOfficialPack(
        settingsFolder,
        "site-settings",
      );
      if (!packCheck.ok) {
        onMessage(formatOfficialPackValidationMessage(t, packCheck.error));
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
        onMessage(t("system.import.noDataJson"));
        return;
      }

      data = JSON.parse(await jsonFile.text());
      imageMap = buildImageMap(imageFiles);

      const defaults = getDefaultSiteSettings();
      const tasks: Array<{ label: string; run: () => Promise<void> }> = [];

      const resolveAssetPath = async (
        filename: string | undefined,
        fallback: string,
        uploaded: string[],
      ): Promise<string> => {
        const imageName = filename?.trim();
        if (!imageName) return fallback;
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
            const site = data.site ?? {};
            const assets = data.assets ?? {};
            const logoPath = await resolveAssetPath(
              assets.logo,
              themeAssets.brandLogo,
              uploaded,
            );
            const logoWhitePath = await resolveAssetPath(
              assets.logoWhite,
              themeAssets.brandLogoWhite,
              uploaded,
            );
            const faviconPath = await resolveAssetPath(
              assets.favicon,
              themeAssets.favicon,
              uploaded,
            );
            const cacheVersion = site.cacheVersion?.trim();

            configsStarted = true;
            await saveSiteSettings(
              [
                {
                  key: SITE_CONFIG_KEYS.name,
                  value: site.name?.trim() || defaults.name,
                  description: "Default site display name",
                  category: "site",
                },
                {
                  key: SITE_CONFIG_KEYS.url,
                  value: (site.url?.trim() || defaults.url).replace(/\/$/, ""),
                  description: "Public site URL (no trailing slash)",
                  category: "site",
                },
                ...(site.tagline?.trim()
                  ? [
                      {
                        key: SITE_CONFIG_KEYS.tagline,
                        value: site.tagline.trim(),
                        description: "Site tagline / subtitle",
                        category: "site",
                      },
                    ]
                  : []),
                {
                  key: SITE_CONFIG_KEYS.names,
                  value: serializeSiteLocalizedNames(
                    omitDisabledLanguageKeys(
                      site.names ?? {},
                      allowedLanguages,
                    ) ?? {},
                  ),
                  description: "Localized site names JSON",
                  category: "site",
                },
                {
                  key: SITE_CONFIG_KEYS.logoUrl,
                  value: logoPath,
                  description: "Site logo path or URL",
                  category: "site",
                },
                {
                  key: SITE_CONFIG_KEYS.logoWhiteUrl,
                  value: logoWhitePath,
                  description: "Site logo (light/white) path or URL",
                  category: "site",
                },
                {
                  key: SITE_CONFIG_KEYS.faviconUrl,
                  value: faviconPath,
                  description: "Favicon / apple-touch-icon path or URL",
                  category: "site",
                },
                ...(cacheVersion
                  ? [
                      {
                        key: SITE_CONFIG_KEYS.cacheVersion,
                        value: cacheVersion,
                      },
                    ]
                  : []),
              ],
              uploaded,
            );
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
            const site = data.site ?? {};
            const email = data.email ?? {};
            const emailTasks: UpsertSystemConfigInput[] = [
              {
                key: SITE_CONFIG_KEYS.emailFromName,
                value: site.emailFromName?.trim() || "",
                description: "Email sender display name",
                category: "email",
              },
              {
                key: SITE_CONFIG_KEYS.emailFromAddress,
                value: site.emailFromAddress?.trim() || "",
                description: "Email sender address",
                category: "email",
              },
              {
                key: SITE_CONFIG_KEYS.smtpHost,
                value: email.smtpHost?.trim() || "",
                description: "SMTP server host",
                category: "email",
              },
              {
                key: SITE_CONFIG_KEYS.smtpPort,
                value: email.smtpPort?.trim() || "465",
                description: "SMTP server port",
                category: "email",
              },
              {
                key: SITE_CONFIG_KEYS.smtpUsername,
                value: email.smtpUsername?.trim() || "",
                description: "SMTP login username",
                category: "email",
              },
            ];

            emailTasks.push(
              {
                key: EMAIL_MODULE_CONFIG_KEYS.imapEnabled,
                value: email.imapEnabled === true ? "true" : "false",
                description: "Enable IMAP inbox polling",
                category: "email",
              },
              {
                key: EMAIL_MODULE_CONFIG_KEYS.imapHost,
                value: email.imapHost?.trim() || "",
                description: "IMAP server host",
                category: "email",
              },
              {
                key: EMAIL_MODULE_CONFIG_KEYS.imapPort,
                value: email.imapPort?.trim() || "993",
                description: "IMAP server port",
                category: "email",
              },
            );

            await saveGen3EmailSettings(emailTasks);
          },
        });
      }

      for (let i = 0; i < tasks.length; i++) {
        await tasks[i].run();
        onProgress(Math.round(((i + 1) / tasks.length) * 100));
      }

      onMessage(t("system.import.siteSettingsSuccess"));
      setSettingsFolder(null);
    } catch (error) {
      console.error("Site settings import failed:", error);
      onMessage(
        t("system.import.importFailed", {
          error:
            error instanceof Error ? error.message : t("common.pleaseRetry"),
        }),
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
