"use client";
import {
  formatAdminImportMessage,
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";
import { validPromotionSlug } from "@/lib/admin/promotionSlug";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { stringifyEnabledLocalized } from "@/lib/i18n/enabledImportLanguages";
import {
  mergeMissingLocalizedLanguages,
  overlayLocalizedLanguages,
  stringifyLocalizedRecord,
} from "@/lib/i18n/mergeMissingImportLanguages";
import { useAllowedImportLanguages } from "@/lib/i18n/useAllowedImportLanguages";
import FolderImportControls from "./FolderImportControls";
import {
  listAdminPromotions,
  saveAdminPromotion,
} from "@/lib/admin/gen3Promotions";
import {
  listAdminProductIndex,
  loadAdminVariantPrices,
} from "@/lib/admin/gen3Products";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { getBrandCategoryKey } from "@/utils/testImportDedup";

import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  filterItemVariantRules,
  filterKnownProductSlugs,
  parseItemVariantRules,
  resolvePromotionWindow,
  variantIdsFromRules,
} from "@/lib/admin/promotionImport";
import type { VariantRule } from "@/lib/kit/resolveEffectivePrice";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface PromotionImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type PromotionData = {
  slug?: string;
  name?: Record<string, string>;
  promotionType?: string;
  discountType?: string;
  discountValue?: number;
  variantRules?: Record<string, VariantRule>;
  minOrderAmount?: number;
  productSlugs?: string[];
  startDate?: string;
  endDate?: string;
  startOffsetDays?: number;
  endOffsetDays?: number;
  priority?: number;
  isActive?: boolean;
};

export default function PromotionImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: PromotionImportSectionProps) {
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

      const packCheck = await validateOfficialPack(folder, "promotions");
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

      const items: PromotionData[] = JSON.parse(await jsonEntry.text());
      if (!Array.isArray(items)) {
        onMessage(t("system.import.validation.dataJsonMustBeArray"), "warning");
        return;
      }

      const [existing, products] = await Promise.all([
        listAdminPromotions(),
        listAdminProductIndex(),
      ]);
      const existingProductSlugs = new Set(
        (products || [])
          .map((product) => product.slug?.trim())
          .filter((slug): slug is string => Boolean(slug)),
      );
      const variantsBySlug = await loadAdminVariantPrices([
        ...existingProductSlugs,
      ]);
      const knownVariantIds = new Set(
        [...variantsBySlug.values()].flatMap((variants) =>
          variants.map((variant) => variant.id),
        ),
      );

      const existingByKey = new Map(
        existing
          .map((item) => {
            try {
              const name =
                typeof item.name === "string"
                  ? JSON.parse(item.name)
                  : item.name;
              return [
                item.promotionType === "ITEM_PERCENTAGE"
                  ? "item:" + item.slug
                  : getBrandCategoryKey(name as Record<string, string>),
                item,
              ] as const;
            } catch {
              return ["", item] as const;
            }
          })
          .filter(([key]) => Boolean(key)),
      );
      const seenKeys = new Set(existingByKey.keys());
      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const failed: string[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const key =
          item.promotionType === "ORDER_THRESHOLD"
            ? getBrandCategoryKey(item.name)
            : "item:" + item.slug;

        try {
          if (
            item.promotionType !== "ORDER_THRESHOLD" &&
            !validPromotionSlug(item.slug)
          )
            throw new Error(t("marketing.invalidSlug"));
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
            if (!updateExisting) {
              const filled = mergeMissingLocalizedLanguages(
                current.name,
                item.name,
                allowedLanguages,
              );
              const filledName = stringifyLocalizedRecord(filled.value);
              if (!filled.changed || !filledName) {
                skipped++;
                onProgress(Math.round(((i + 1) / items.length) * 100));
                continue;
              }
              await saveAdminPromotion({
                id: current.id,
                slug: current.slug,
                name: filledName,
                promotionType: current.promotionType,
                startDate: current.startDate,
                endDate: current.endDate,
                productSlugs: current.productSlugs,
                variantIds: current.variantIds,
                discountType: current.discountType,
                discountValue: current.discountValue ?? 0,
                variantRules: current.variantRules,
                minOrderAmount: current.minOrderAmount,
                priority: current.priority,
                isActive: current.isActive,
              });
              updated++;
              onProgress(Math.round(((i + 1) / items.length) * 100));
              continue;
            }
          }

          const promotionType =
            item.promotionType === "ORDER_THRESHOLD"
              ? "ORDER_THRESHOLD"
              : "ITEM_PERCENTAGE";
          const window = resolvePromotionWindow(item);
          if (!window) {
            throw new Error(t("system.import.invalidPromotionWindow"));
          }

          const rawSlugs = Array.isArray(item.productSlugs)
            ? item.productSlugs
            : [];
          const matchedSlugs = filterKnownProductSlugs(
            rawSlugs,
            existingProductSlugs,
          );
          if (
            promotionType === "ITEM_PERCENTAGE" &&
            matchedSlugs.length === 0
          ) {
            skipped++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }
          if (
            promotionType === "ORDER_THRESHOLD" &&
            rawSlugs.length > 0 &&
            matchedSlugs.length === 0
          ) {
            skipped++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          const parsedRules =
            promotionType === "ITEM_PERCENTAGE"
              ? parseItemVariantRules(item.variantRules)
              : null;
          if (promotionType === "ITEM_PERCENTAGE" && !parsedRules) {
            throw new Error(t("system.import.invalidPromotionDiscount"));
          }
          const variantRules =
            promotionType === "ITEM_PERCENTAGE" && parsedRules
              ? filterItemVariantRules(
                  parsedRules,
                  new Set(matchedSlugs),
                  knownVariantIds,
                )
              : null;
          if (
            promotionType === "ITEM_PERCENTAGE" &&
            (!variantRules || Object.keys(variantRules).length === 0)
          ) {
            skipped++;
            onProgress(Math.round(((i + 1) / items.length) * 100));
            continue;
          }

          const discountValue = Number(item.discountValue);
          const discountType =
            promotionType === "ITEM_PERCENTAGE"
              ? "ITEM_RULES"
              : item.discountType === "FIXED_AMOUNT"
                ? "FIXED_AMOUNT"
                : "PERCENTAGE";
          if (
            promotionType === "ORDER_THRESHOLD" &&
            (!Number.isFinite(discountValue) || discountValue <= 0)
          ) {
            throw new Error(t("system.import.invalidPromotionDiscount"));
          }

          const minOrderAmount = Number(item.minOrderAmount);
          if (
            promotionType === "ORDER_THRESHOLD" &&
            (!Number.isFinite(minOrderAmount) || minOrderAmount <= 0)
          ) {
            throw new Error(t("system.import.invalidPromotionDiscount"));
          }

          const current = seenKeys.has(key)
            ? existingByKey.get(key)
            : undefined;
          const promotionName = current
            ? stringifyLocalizedRecord(
                overlayLocalizedLanguages(
                  current.name,
                  item.name,
                  allowedLanguages,
                ).value,
              )
            : stringifyEnabledLocalized(item.name, allowedLanguages);
          if (!promotionName) {
            throw new Error(
              t("system.import.validation.noEnabledLanguage", {
                name: key || String(i + 1),
              }),
            );
          }

          await saveAdminPromotion({
            id: current?.id,
            name: promotionName,
            slug: promotionType === "ITEM_PERCENTAGE" ? item.slug : null,
            promotionType,
            startDate: window.startDate,
            endDate: window.endDate,
            productSlugs:
              promotionType === "ITEM_PERCENTAGE" || rawSlugs.length > 0
                ? matchedSlugs
                : [],
            discountType,
            discountValue:
              promotionType === "ITEM_PERCENTAGE" ? 0 : discountValue,
            variantRules,
            variantIds:
              promotionType === "ITEM_PERCENTAGE" && variantRules
                ? variantIdsFromRules(variantRules, variantsBySlug)
                : [],
            minOrderAmount:
              promotionType === "ORDER_THRESHOLD" ? minOrderAmount : undefined,
            priority: item.priority ?? current?.priority ?? 0,
            isActive: item.isActive ?? current?.isActive ?? true,
          });

          seenKeys.add(key);
          if (current) updated++;
          else imported++;
        } catch (itemError) {
          console.error(`Promotion import failed [${key}]:`, itemError);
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
            reason: t("system.import.reasons.nameExists"),
          }),
          importSeverity(imported + updated, failed.length),
        );
      } else {
        onMessage(
          formatAdminImportMessage(t, "promotions", {
            imported,
            skipped,
            updated,
          }),
          importSeverity(imported + updated, failed.length),
        );
      }

      if (imported > 0 || updated > 0) {
        await revalidateStorefront("promotions");
      }

      setFolder(null);
    } catch (error) {
      console.error("Promotion import failed:", error);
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
      folderLabel={t("system.import.folders.promotions")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.promotions")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "promotions", selectedCount)
          : undefined
      }
    />
  );
}
