"use client";
import {
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useEnabledLocales } from "@/components/EnabledLocalesProvider";
import FolderImportControls from "./FolderImportControls";
import { getAdminTaxonomy } from "@/lib/admin/gen3Taxonomy";
import {
  buildEnabledImportLanguageSet,
  isEnabledImportLanguage,
} from "@/lib/i18n/enabledImportLanguages";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { saveHeaderMenu } from "@/lib/admin/saveHeaderMenu";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  brandSlugFromMenuImageKey,
  collectMenuImageKeys,
  parseMenuPack,
  rewriteMenuImageKeys,
  type MenuPackError,
} from "@/lib/navigation/menuPack";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface MenusImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

function packErrorMessage(
  t: (key: string, values?: Record<string, string>) => string,
  error: MenuPackError,
): string {
  switch (error.code) {
    case "empty":
      return t("system.import.menusEmpty");
    case "badLanguage":
      return t("system.import.menusBadLanguage", { language: error.language });
    case "badTree":
      return t("system.import.menusBadTree", { language: error.language });
    default:
      return t("system.import.menusInvalid");
  }
}

function findPackImage(files: File[], imageKey: string): File | undefined {
  const wanted = imageKey.replace(/\\/g, "/");
  const base = wanted.split("/").pop() || wanted;
  return files.find((file) => {
    const relative = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
    return (
      relative === wanted ||
      relative.endsWith(`/${wanted}`) ||
      relative.endsWith(`/img/${base}`)
    );
  });
}

export default function MenusImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: MenusImportSectionProps) {
  const t = useTranslations("admin");
  const enabledLocales = useEnabledLocales();
  const allowedLanguages = useMemo(
    () => buildEnabledImportLanguageSet(enabledLocales),
    [enabledLocales],
  );
  const [folder, setFolder] = useState<FileList | null>(null);
  const [selectedCount, setSelectedCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!folder || folder.length === 0) {
      setSelectedCount(null);
      return;
    }
    setSelectedCount(null);
    const jsonFile = Array.from(folder).find(
      (file) => file.name === "data.json",
    );
    if (!jsonFile) {
      setSelectedCount(0);
      return;
    }
    void jsonFile
      .text()
      .then((text) => {
        const parsed = parseMenuPack(JSON.parse(text), {
          includeLanguage: (language) =>
            isEnabledImportLanguage(language, allowedLanguages),
        });
        if (!cancelled)
          setSelectedCount(parsed.ok ? parsed.languages.length : 0);
      })
      .catch(() => {
        if (!cancelled) setSelectedCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [folder, allowedLanguages]);

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);
    const uploaded: string[] = [];
    let saveStarted = false;

    try {
      if (!folder || folder.length === 0) {
        onMessage(t("system.import.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(folder, "menus");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      const files = Array.from(folder);
      const jsonFile = files.find((file) => file.name === "data.json");
      if (!jsonFile) {
        onMessage(t("system.import.noDataJson"), "warning");
        return;
      }

      onProgress(10);
      const parsed = parseMenuPack(JSON.parse(await jsonFile.text()), {
        includeLanguage: (language) =>
          isEnabledImportLanguage(language, allowedLanguages),
      });
      if (!parsed.ok) {
        onMessage(packErrorMessage(t, parsed.error), "warning");
        return;
      }

      const languageNote =
        parsed.skippedLanguages > 0
          ? t("system.import.languageSkipped", {
              count: parsed.skippedLanguages,
            })
          : "";
      if (parsed.languages.length === 0) {
        onMessage(`${t("system.import.menusEmpty")}${languageNote}`, "warning");
        setFolder(null);
        return;
      }

      const imageKeys = [
        ...new Set(
          parsed.languages.flatMap((language) =>
            collectMenuImageKeys(language.items),
          ),
        ),
      ];
      const resolved = new Map<string, string>();

      for (let index = 0; index < imageKeys.length; index += 1) {
        const imageKey = imageKeys[index];
        const stored = await resolveMenuImage(imageKey, files, uploaded);
        if (!stored) {
          onMessage(
            t("system.import.menusImageMissing", { image: imageKey }),
            "warning",
          );
          return;
        }
        resolved.set(imageKey, stored);
        onProgress(10 + Math.round(((index + 1) / imageKeys.length) * 60));
      }

      const languages = parsed.languages.map((language) => ({
        language: language.language,
        items: rewriteMenuImageKeys(language.items, resolved),
      }));

      for (let index = 0; index < languages.length; index += 1) {
        const language = languages[index];
        saveStarted = true;
        await saveHeaderMenu(language.language, language.items);
        onProgress(70 + Math.round(((index + 1) / languages.length) * 25));
      }

      onProgress(100);
      onMessage(
        `${t("system.import.menusSuccess", { count: languages.length })}${languageNote}`,
        importSeverity(languages.length, 0, languageNote ? 1 : 0),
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
      if (saveStarted) {
        await revalidateStorefront("site");
      } else if (uploaded.length > 0) {
        await deleteAdminImages(uploaded);
      }
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={folder}
      onFolderSelect={setFolder}
      onImport={handleImport}
      loading={loading}
      folderLabel={t("system.import.folders.menus")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.menus")}
      confirmMode="overwrite"
      statusText={
        folder
          ? selectedCount == null
            ? t("system.import.countingSelection")
            : t("system.import.menusSelected", { count: selectedCount })
          : undefined
      }
    />
  );
}

async function resolveMenuImage(
  imageKey: string,
  files: File[],
  uploaded: string[],
): Promise<string | null> {
  if (imageKey.startsWith("zivo-gallery/")) return imageKey;

  const packed = findPackImage(files, imageKey);
  if (packed) {
    const stored = await uploadAdminImage(
      packed,
      "zivo-gallery/storefrontsite",
    );
    uploaded.push(stored);
    return stored;
  }

  const slug = brandSlugFromMenuImageKey(imageKey);
  if (!slug) return null;
  const brand = await getAdminTaxonomy("brands", slug);
  return brand?.logo?.trim() || null;
}
