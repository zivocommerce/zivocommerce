"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { storeInputDate, toDatetimeLocal } from "@/lib/admin/datetimeLocal";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import {
  Box,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  MenuItem,
} from "@mui/material";
import { useTranslations } from "next-intl";
import {
  getAdminPromotion,
  saveAdminPromotion,
} from "@/lib/admin/gen3Promotions";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { parsePromotionName } from "@/lib/pricing/resolveEffectivePrice";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type FlashMessage = { text: string; severity: "success" | "error" } | null;

export default function EditThresholdPage() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const [names, setNames] = useState<Record<string, string>>({});
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState(100);
  const [discountType, setDiscountType] = useState("FIXED_AMOUNT");
  const [discountValue, setDiscountValue] = useState(10);
  const [productSlugs, setProductSlugs] = useState<string[]>([]);
  const [priority, setPriority] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<FlashMessage>(null);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const load = useCallback(async () => {
    try {
      const data = await getAdminPromotion(id);
      if (!data || data.promotionType !== "ORDER_THRESHOLD") {
        setMessage({
          text: t("marketing.thresholdNotFound"),
          severity: "error",
        });
        return;
      }
      setNames(parsePromotionName(data.name));
      setStartDate(toDatetimeLocal(data.startDate));
      setEndDate(toDatetimeLocal(data.endDate));
      setMinOrderAmount(data.minOrderAmount ?? 0);
      setDiscountType(data.discountType);
      setDiscountValue(data.discountValue);
      setPriority(data.priority);
      setIsActive(data.isActive);
      setProductSlugs(data.productSlugs);
      setLoaded(true);
    } catch (error) {
      console.error("Failed to load threshold promotion:", error);
      setMessage({ text: t("common.loadFailed"), severity: "error" });
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loaded || message?.severity === "success") return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("marketing.campaignName"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!startDate) missing.push(t("dateRange.startTime"));
    if (!endDate) missing.push(t("dateRange.endTime"));
    if (minOrderAmount <= 0) missing.push(t("marketing.minOrderAmountUsd"));
    if (discountValue <= 0) missing.push(t("marketing.reductionValue"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    if (storeInputDate(startDate) >= storeInputDate(endDate)) {
      setMessage({ text: t("marketing.checkTimeRange"), severity: "error" });
      return;
    }
    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v.trim()),
      );
      await saveAdminPromotion({
        id,
        name: JSON.stringify(nameData),
        promotionType: "ORDER_THRESHOLD",
        productSlugs,
        discountType,
        discountValue,
        minOrderAmount,
        startDate: storeInputDate(startDate).toISOString(),
        endDate: storeInputDate(endDate).toISOString(),
        priority,
        isActive,
      });
      await revalidateStorefront("promotions");
      setMessage({
        text: t("marketing.saveThresholdSuccess"),
        severity: "success",
      });
    } catch {
      setMessage({
        text: t("marketing.saveThresholdFailed"),
        severity: "error",
      });
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  if (loading) {
    return (
      <AdminPage maxWidth="md">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader title={t("marketing.editThreshold")} />
      {missingFieldsDialog}
      <AdminSuccessDialog
        open={message?.severity === "success"}
        message={message?.text ?? ""}
        onConfirm={() => {
          const nextLocale = storefrontLocaleFromPathname(
            window.location.pathname,
          );
          router.push(adminHref(nextLocale, "/admin/promotions/thresholds"));
        }}
      />
      <>
        {message?.severity === "error" ? (
          <AdminErrorDialog
            message={message.text}
            onClose={() => setMessage(null)}
          />
        ) : null}
        <Box
          component="form"
          className="admin-form"
          noValidate
          onSubmit={handleSubmit}
        >
          <AdminFormSection title={t("products.basicInfoSection")}>
            <LocalizedTextField
              languages={contentLanguages}
              label={t("marketing.campaignName")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
            />
            <TextField
              label={t("marketing.minOrderAmountUsd")}
              type="number"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(Number(e.target.value))}
            />
            <TextField
              select
              label={t("marketing.discountType")}
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value)}
            >
              <MenuItem value="FIXED_AMOUNT">
                {t("marketing.discountTypeFixed")}
              </MenuItem>
              <MenuItem value="PERCENTAGE">
                {t("marketing.discountTypePercentageShort")}
              </MenuItem>
            </TextField>
            <TextField
              label={t("marketing.reductionValue")}
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
            />
            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                label={t("dateRange.startTime")}
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                fullWidth
              />
              <TextField
                label={t("dateRange.endTime")}
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                fullWidth
              />
            </Box>
            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("common.enabled")}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!loaded || saving || message?.severity === "success"}
            >
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
