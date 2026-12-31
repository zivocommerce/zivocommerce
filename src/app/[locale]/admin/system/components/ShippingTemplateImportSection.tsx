"use client";
import {
  formatAdminImportMessage,
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  listGen3ShippingTemplates,
  listGen3ShippingVariants,
  saveGen3ShippingTemplate,
  updateGen3ShippingSettings,
} from "@/lib/shipping/gen3Shipping";
import {
  listGen3PickupPoints,
  saveGen3PickupPoint,
} from "@/lib/pickup/gen3Pickup";
import type { RegionConfig } from "@/config/shippingTemplatePresets";

import { getCarrierByName, SHIPPING_CARRIERS } from "@/config/shippingCarriers";
import FolderImportControls from "./FolderImportControls";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";
import { batchAssignVariantShippingTemplate } from "@/lib/shipping/batchAssignVariantShippingTemplate";
import {
  isOfficialShippingPack,
  parseOfficialShippingPack,
  type OfficialShippingTemplateRow,
} from "@/lib/admin/parseOfficialShippingPack";

/** Default carrier name when an imported option is missing or unknown. */
function getDefaultOfficialShippingCarrierName(): string {
  return SHIPPING_CARRIERS[0]?.name ?? "SF Express";
}

function resolveShippingOptionName(rawName: string | undefined): string {
  const trimmed = rawName?.trim();
  if (trimmed) {
    return trimmed;
  }
  return getDefaultOfficialShippingCarrierName();
}

interface ShippingTemplateImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

function pickupPointKey(point: {
  name?: string | null;
  addressLine1?: string | null;
  country?: string | null;
}): string | null {
  const name = point.name?.trim();
  const addressLine1 = point.addressLine1?.trim();
  const country = point.country?.trim().toUpperCase();
  if (!name || !addressLine1 || !country) return null;
  return `${name}|${addressLine1}|${country}`;
}

function normalizeConfig(
  config: OfficialShippingTemplateRow["config"],
): Record<string, { options: RegionConfig["options"] }> | null {
  if (!config || typeof config !== "object") return null;

  const normalized: Record<string, { options: RegionConfig["options"] }> = {};
  for (const [country, region] of Object.entries(
    config as Record<string, { options?: RegionConfig["options"] }>,
  )) {
    if (!region?.options?.length) continue;
    normalized[country] = {
      options: region.options.map((option) => {
        const name = resolveShippingOptionName(option.name);
        const carrier = getCarrierByName(name);
        return {
          ...option,
          name,
          estimatedDays:
            option.estimatedDays ??
            carrier?.estimatedDays ??
            option.estimatedDays,
        };
      }),
    };
  }

  return Object.keys(normalized).length > 0 ? normalized : null;
}

export default function ShippingTemplateImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: ShippingTemplateImportSectionProps) {
  const t = useTranslations("admin");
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

      const packCheck = await validateOfficialPack(
        folder,
        "shipping-templates",
      );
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

      const rawPack = JSON.parse(await jsonEntry.text());
      if (!isOfficialShippingPack(rawPack)) {
        onMessage(t("system.import.invalidShippingPack"), "warning");
        return;
      }
      const pack = parseOfficialShippingPack(rawPack);
      const items = pack.templates;

      const [existing, variants] = await Promise.all([
        listGen3ShippingTemplates(),
        listGen3ShippingVariants(undefined, true),
      ]);
      const existingByName = new Map(
        existing.map((item) => [item.name.trim(), item.id]),
      );
      const existingTemplatesByName = new Map(
        existing.map((item) => [item.name.trim(), item]),
      );
      const variantsBySku = new Map(
        variants.map((variant) => [variant.sku, variant]),
      );

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const failed: string[] = [];
      const missingSkuWarnings: string[] = [];
      const templateTotal = Math.max(items.length, 1);

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const name = item.name?.trim();

        try {
          if (!name) {
            skipped++;
            onProgress(Math.round(((i + 1) / templateTotal) * 80));
            continue;
          }

          const alreadyExisted = existingByName.get(name);
          let templateId = alreadyExisted;
          if (!templateId) {
            const config = normalizeConfig(item.config);
            if (!config) {
              throw new Error(t("system.import.invalidShippingConfig"));
            }

            templateId = await saveGen3ShippingTemplate({
              name,
              description: item.description || undefined,
              type: item.type || "fixed",
              config,
              isActive: item.isActive ?? true,
            });
            existingByName.set(name, templateId);
            imported++;
          } else if (updateExisting) {
            const config = normalizeConfig(item.config);
            if (!config) {
              throw new Error(t("system.import.invalidShippingConfig"));
            }
            const current = existingTemplatesByName.get(name);
            await saveGen3ShippingTemplate(
              {
                name,
                description:
                  item.description || current?.description || undefined,
                type: item.type || current?.type || "fixed",
                config,
                isActive: item.isActive ?? current?.isActive ?? true,
              },
              templateId,
            );
          }

          const skus = item.skus ?? [];
          const variantIds: string[] = [];
          const missingSkus: string[] = [];
          let inactiveCount = 0;
          for (const sku of skus) {
            const variant = variantsBySku.get(sku);
            if (!variant) missingSkus.push(sku);
            else if (variant.isActive) variantIds.push(variant.id);
            else inactiveCount++;
          }

          if (variantIds.length > 0 || inactiveCount > 0) {
            const { succeeded, failed: bindFailed } =
              await batchAssignVariantShippingTemplate(variantIds, templateId);
            const failedBindings = bindFailed + inactiveCount;
            if (failedBindings > 0) {
              failed.push(
                t("system.import.bindFailed", {
                  name,
                  failed: failedBindings,
                  total: succeeded + failedBindings,
                }),
              );
            } else if (alreadyExisted) {
              updated++;
            }
          } else if (alreadyExisted) {
            if (updateExisting) updated++;
            else skipped++;
          }

          if (missingSkus.length > 0) {
            missingSkuWarnings.push(`${name}: ${missingSkus.join(", ")}`);
          }
        } catch (itemError) {
          console.error(
            `Shipping template import failed [${name}]:`,
            itemError,
          );
          failed.push(name || t("system.import.itemIndex", { index: i + 1 }));
        }

        onProgress(Math.round(((i + 1) / templateTotal) * 80));
      }

      if (pack.pickupPoints.length > 0) {
        const existingPoints = await listGen3PickupPoints();
        const existingByCode = new Map(
          existingPoints
            .filter((point) => point.code?.trim())
            .map((point) => [point.code!.trim(), point]),
        );
        const existingByKey = new Map(
          existingPoints
            .map((point) => {
              const key = pickupPointKey(point);
              return key ? ([key, point] as const) : null;
            })
            .filter(
              (
                entry,
              ): entry is readonly [string, (typeof existingPoints)[number]] =>
                Boolean(entry),
            ),
        );
        const existingCodes = new Set(existingByCode.keys());
        const existingKeys = new Set(existingByKey.keys());

        for (const [index, point] of pack.pickupPoints.entries()) {
          const name = point.name?.trim();
          const addressLine1 = point.addressLine1?.trim();
          const country = point.country?.trim().toUpperCase();
          const code = point.code?.trim();
          if (!name || !addressLine1 || !country) {
            failed.push(t("system.import.itemIndex", { index: index + 1 }));
            continue;
          }
          const key = `${name}|${addressLine1}|${country}`;
          const currentPoint =
            (code ? existingByCode.get(code) : undefined) ??
            existingByKey.get(key);
          if (currentPoint && !updateExisting) {
            skipped++;
            continue;
          }
          if (currentPoint && updateExisting) {
            try {
              await saveGen3PickupPoint(
                {
                  name,
                  code: code || currentPoint.code || undefined,
                  phone: point.phone?.trim() || currentPoint.phone || undefined,
                  country,
                  province:
                    point.province?.trim() ||
                    currentPoint.province ||
                    undefined,
                  city: point.city?.trim() || currentPoint.city || undefined,
                  district:
                    point.district?.trim() ||
                    currentPoint.district ||
                    undefined,
                  addressLine1,
                  addressLine2:
                    point.addressLine2?.trim() ||
                    currentPoint.addressLine2 ||
                    undefined,
                  postalCode:
                    point.postalCode?.trim() ||
                    currentPoint.postalCode ||
                    undefined,
                  businessHours:
                    point.businessHours?.trim() ||
                    currentPoint.businessHours ||
                    undefined,
                  instructions:
                    point.instructions?.trim() ||
                    currentPoint.instructions ||
                    undefined,
                  isActive: point.isActive ?? currentPoint.isActive,
                  sortOrder: point.sortOrder ?? currentPoint.sortOrder,
                },
                currentPoint.id,
              );
              updated++;
            } catch (error) {
              console.error("Pickup point import failed:", error);
              failed.push(name);
            }
            continue;
          }
          try {
            await saveGen3PickupPoint({
              name,
              code: code || undefined,
              phone: point.phone?.trim() || undefined,
              country,
              province: point.province?.trim() || undefined,
              city: point.city?.trim() || undefined,
              district: point.district?.trim() || undefined,
              addressLine1,
              addressLine2: point.addressLine2?.trim() || undefined,
              postalCode: point.postalCode?.trim() || undefined,
              businessHours: point.businessHours?.trim() || undefined,
              instructions: point.instructions?.trim() || undefined,
              isActive: point.isActive ?? true,
              sortOrder: point.sortOrder ?? index,
            });
          } catch (error) {
            console.error("Pickup point import failed:", error);
            failed.push(name);
            continue;
          }
          if (code) existingCodes.add(code);
          existingKeys.add(key);
          imported++;
        }
      }

      if (pack.pickupEnabled) {
        await updateGen3ShippingSettings({ pickup_enabled: true });
      }

      onProgress(100);

      const summary =
        failed.length > 0
          ? t("system.import.shippingPartialFailed", {
              imported,
              updated,
              skipped,
              failed: failed.length,
              names: failed.join(", "),
            })
          : formatAdminImportMessage(t, "shippingTemplates", {
              imported,
              updated,
              skipped,
            });
      onMessage(
        missingSkuWarnings.length > 0
          ? `${summary} ${t("system.import.missingSkusWarning", {
              names: missingSkuWarnings.join("; "),
            })}`
          : summary,
        importSeverity(
          imported + updated,
          failed.length,
          missingSkuWarnings.length,
        ),
      );

      setFolder(null);
    } catch (error) {
      console.error("Shipping template import failed:", error);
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
      folderLabel={t("system.import.folders.shippingTemplates")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.shippingTemplates")}
      confirmMode="shipping"
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "shippingTemplates", selectedCount)
          : undefined
      }
    />
  );
}
