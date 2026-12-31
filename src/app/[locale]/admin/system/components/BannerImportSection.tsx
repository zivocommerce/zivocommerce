"use client";
import {
  formatAdminImportMessage,
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useEnabledLocales } from "@/components/EnabledLocalesProvider";
import {
  buildEnabledImportLanguageSet,
  isEnabledImportLanguage,
  omitDisabledLanguageKeys,
} from "@/lib/i18n/enabledImportLanguages";
import FolderImportControls from "./FolderImportControls";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { gen3StorefrontBanners } from "@/lib/admin/gen3StorefrontBanners";
import { MODEL_LIST_PAGE_SIZE, listAllModelPages } from "@/lib/data/listAll";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

import {
  compactLocalizedMap,
  existingBannerDedupKey,
  getBannerImportDedupKey,
  officialBannerImportPosition,
  officialBannerPositionError,
  type OfficialBannerData,
} from "@/lib/banners/bannerImport";
import { normalizeBannerLocale } from "@/lib/banners/bannerLocale";
import { isColorCapableBannerPosition } from "@/lib/banners/positions";
import { normalizeBannerColor } from "@/lib/banners/bannerSurface";
import { deleteBannerImageIfOrphan } from "@/lib/banners/bannerStorageCleanup";
import { normalizeBannerUrl } from "@/utils/bannerLink";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface BannerImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
  /** Official pack id. Feature banners and page chrome reuse this importer. */
  pack?: "carousel" | "layout";
}

function buildImageMap(files: File[]): Map<string, File> {
  const map = new Map<string, File>();
  for (const file of files) {
    if (file.name.match(/\.(jpg|jpeg|png|webp|svg)$/i)) {
      map.set(file.name, file);
    }
  }
  return map;
}

export default function BannerImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
  pack = "carousel",
}: BannerImportSectionProps) {
  const entityKey = pack === "layout" ? "layout" : "banners";
  const t = useTranslations("admin");
  const enabledLocales = useEnabledLocales();
  const allowedLanguages = useMemo(
    () => buildEnabledImportLanguageSet(enabledLocales),
    [enabledLocales],
  );
  const [carouselFolder, setCarouselFolder] = useState<FileList | null>(null);
  const selectedCount = useOfficialImportSelectionCount(
    carouselFolder,
    "jsonArray",
  );

  const handleImportBanners = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      if (!carouselFolder || carouselFolder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(
        carouselFolder,
        pack === "layout" ? "layout" : "carousel",
      );
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }
      const actualPack = packCheck.manifest.pack;

      let jsonFile: File | undefined;
      const imageFiles: File[] = [];

      for (const file of Array.from(carouselFolder)) {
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

      const banners: OfficialBannerData[] = JSON.parse(await jsonFile.text());
      if (!Array.isArray(banners)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }
      const imageMap = buildImageMap(imageFiles);

      const existing = await listAllModelPages((nextToken) =>
        gen3StorefrontBanners.list({
          limit: MODEL_LIST_PAGE_SIZE,
          nextToken,
        }),
      );
      const existingByKey = new Map(
        (existing ?? [])
          .filter((item): item is NonNullable<typeof item> => item != null)
          .map((item) => [existingBannerDedupKey(item), item] as const)
          .filter(([key]) => Boolean(key)),
      );

      let imported = 0;
      let skipped = 0;
      let languageSkipped = 0;
      const failed: string[] = [];

      for (let i = 0; i < banners.length; i++) {
        const banner = banners[i];
        const locale = normalizeBannerLocale(banner.locale);
        const keyHint =
          banner.slug?.trim() ||
          getBannerImportDedupKey({ ...banner, locale }) ||
          String(i + 1);

        try {
          if (!locale) {
            failed.push(
              t("system.import.validation.missingLocale", { key: keyHint }),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          if (!isEnabledImportLanguage(locale, allowedLanguages)) {
            languageSkipped++;
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          if (!banner.slug?.trim()) {
            failed.push(
              t("system.import.validation.missingSlug", { key: keyHint }),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          const positionError = officialBannerPositionError(
            actualPack,
            banner.position,
          );
          if (positionError) {
            failed.push(
              t(
                `system.import.validation.${positionError}` as "system.import.validation.wrongLayoutPosition",
                {
                  key: keyHint,
                },
              ),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          const key = getBannerImportDedupKey({ ...banner, locale });
          const current = key ? existingByKey.get(key) : undefined;
          const position = officialBannerImportPosition(
            actualPack,
            banner.position,
          );
          const colorCapable = isColorCapableBannerPosition(position);
          const backgroundColor = colorCapable
            ? normalizeBannerColor(banner.backgroundColor)
            : null;
          const imageName = banner.image?.trim();
          if (!imageName && !backgroundColor) {
            failed.push(
              t(
                colorCapable
                  ? "system.import.validation.missingImageOrColor"
                  : "system.import.validation.missingImage",
                { key },
              ),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }
          if (
            colorCapable &&
            banner.backgroundColor?.trim() &&
            !backgroundColor
          ) {
            failed.push(
              t("system.import.validation.invalidBackgroundColor", { key }),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          const imageFile = imageName ? imageMap.get(imageName) : undefined;
          if (imageName && !imageFile) {
            failed.push(
              t("system.import.validation.imageNotFound", {
                key,
                imageName,
              }),
            );
            onProgress(Math.round(((i + 1) / banners.length) * 100));
            continue;
          }

          const eyebrow = omitDisabledLanguageKeys(
            compactLocalizedMap(banner.eyebrow),
            allowedLanguages,
          );
          const title = omitDisabledLanguageKeys(
            compactLocalizedMap(banner.title),
            allowedLanguages,
          );
          const subtitle = omitDisabledLanguageKeys(
            compactLocalizedMap(banner.subtitle),
            allowedLanguages,
          );
          const buttonText = omitDisabledLanguageKeys(
            compactLocalizedMap(banner.buttonText),
            allowedLanguages,
          );

          let uploadedPath: string | undefined;
          let createdId: string | undefined;
          try {
            if (imageFile) {
              uploadedPath = await uploadAdminImage(
                imageFile,
                "zivo-gallery/pennants",
              );
            }

            const payload = {
              eyebrow: eyebrow ? JSON.stringify(eyebrow) : undefined,
              title: title ? JSON.stringify(title) : undefined,
              subtitle: subtitle ? JSON.stringify(subtitle) : undefined,
              buttonText: buttonText ? JSON.stringify(buttonText) : undefined,
              imageKey: uploadedPath ?? null,
              backgroundColor,
              slug: banner.slug.trim(),
              url: normalizeBannerUrl(banner.url || ""),
              position,
              locale,
              startDate: banner.startDate,
              endDate: banner.endDate,
              sortOrder: banner.sortOrder ?? 0,
              isActive: banner.isActive ?? true,
            };

            if (current?.id) {
              await gen3StorefrontBanners.update({
                id: current.id,
                ...payload,
              });
              if (current.imageKey && current.imageKey !== uploadedPath) {
                await deleteBannerImageIfOrphan(current.imageKey, {
                  excludeBannerId: current.id,
                });
              }
              uploadedPath = undefined;
              imported++;
            } else {
              const { data, errors } =
                await gen3StorefrontBanners.create(payload);

              if (errors?.length || !data?.id) {
                createdId = data?.id;
                throw new Error(
                  errors?.map((error) => error.message).join(", ") ||
                    t("system.import.productCreateFailed"),
                );
              }

              uploadedPath = undefined;
              existingByKey.set(key, data);
              imported++;
            }
          } catch (writeError) {
            let recordGone = !createdId;
            if (createdId) {
              try {
                const { errors: deleteErrors } =
                  await gen3StorefrontBanners.delete({ id: createdId });
                recordGone = !deleteErrors?.length;
              } catch (deleteError) {
                recordGone = false;
                console.error(
                  `Rollback banner failed [${createdId}]`,
                  deleteError,
                );
              }
            }
            if (recordGone && uploadedPath) {
              await deleteAdminImages([uploadedPath]);
            }
            if (!recordGone) {
              throw new Error(
                t("system.import.validation.rollbackFailed", {
                  name: keyHint,
                }),
              );
            }
            throw writeError;
          }
        } catch (bannerError) {
          console.error(`Banner import failed [${keyHint}]:`, bannerError);
          failed.push(
            bannerError instanceof Error ? bannerError.message : keyHint,
          );
        }

        onProgress(Math.round(((i + 1) / banners.length) * 100));
      }

      const languageNote =
        languageSkipped > 0
          ? t("system.import.languageSkipped", { count: languageSkipped })
          : "";

      if (failed.length > 0) {
        onMessage(
          t("system.import.partialComplete", {
            imported,
            skipped,
            failed: failed.length,
            names: failed.join(", "),
            reason: t("system.import.reasons.alreadyExists"),
          }) + languageNote,
          importSeverity(imported, failed.length, languageNote ? 1 : 0),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, entityKey, { imported, skipped }) +
            languageNote,
          importSeverity(imported, failed.length, languageNote ? 1 : 0),
        );
      }

      if (imported > 0) {
        await revalidateStorefront("banners");
      }

      setCarouselFolder(null);
    } catch (error) {
      console.error("Banner import failed:", error);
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
      folder={carouselFolder}
      onFolderSelect={setCarouselFolder}
      onImport={handleImportBanners}
      loading={loading}
      folderLabel={t(`system.import.folders.${entityKey}`)}
      importLabel={t("system.import.startImport")}
      hint={t(`system.import.hints.${entityKey}`)}
      statusText={
        carouselFolder
          ? formatImportSelectionStatus(t, entityKey, selectedCount)
          : undefined
      }
    />
  );
}
