"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { storeInputDate } from "@/lib/admin/datetimeLocal";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Box,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  FormHelperText,
  MenuItem,
} from "@mui/material";
import { useTranslations } from "next-intl";
import { lookupCouponOwners, saveAdminCoupon } from "@/lib/admin/gen3Coupons";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { generateCouponCode } from "@/utils/generateCouponCode";
import AdminDateRangeField from "@/components/admin/AdminDateRangeField";
import AllowedOwnersField from "@/components/admin/AllowedOwnersField";
import CouponNameTemplatePicker from "@/components/admin/CouponNameTemplatePicker";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import CouponTips from "@/components/admin/CouponTips";
import { parseAllowedOwnerInput } from "@/utils/resolveAllowedOwners";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type FlashMessage = { text: string; severity: "success" | "error" } | null;

export default function AddCouponPage() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const [nameTemplateId, setNameTemplateId] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const [code, setCode] = useState(() => generateCouponCode());
  const [type, setType] = useState("FIXED_AMOUNT");
  const [value, setValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [maxDiscountAmount, setMaxDiscountAmount] = useState(0);
  const [audience, setAudience] = useState("PUBLIC");
  const [allowedOwnersText, setAllowedOwnersText] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [usageLimit, setUsageLimit] = useState<number | "">("");
  const [perUserLimit, setPerUserLimit] = useState(1);
  const [stackableWithThreshold, setStackableWithThreshold] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<FlashMessage>(null);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message?.severity === "success") return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("common.name"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!code.trim()) missing.push(t("coupons.codeField"));
    if (!startDate) missing.push(t("dateRange.startTime"));
    if (!endDate) missing.push(t("dateRange.endTime"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    const start = storeInputDate(startDate);
    const end = storeInputDate(endDate);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start >= end
    ) {
      setMessage({ text: t("marketing.endAfterStart"), severity: "error" });
      return;
    }

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v.trim()),
      );
      let allowedOwners: string[] | undefined;
      if (audience === "ASSIGNED") {
        const { owners, unresolved } = await lookupCouponOwners(
          parseAllowedOwnerInput(allowedOwnersText),
        );
        if (unresolved.length > 0) {
          setMessage({
            text: t("coupons.usersNotFound", {
              list: unresolved.join("、"),
            }),
            severity: "error",
          });
          setLoading(false);
          return;
        }
        if (owners.length === 0) {
          setMessage({
            text: t("coupons.assignAtLeastOne"),
            severity: "error",
          });
          setLoading(false);
          return;
        }
        allowedOwners = owners;
      }

      await saveAdminCoupon({
        code: code.trim().toUpperCase(),
        name: JSON.stringify(nameData),
        type,
        value,
        minOrderAmount: minOrderAmount || undefined,
        maxDiscountAmount: maxDiscountAmount || undefined,
        audience,
        allowedOwners,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        usageLimit: usageLimit === "" ? undefined : Number(usageLimit),
        perUserLimit,
        stackableWithThreshold,
        isActive,
      });

      setMessage({ text: t("coupons.createSuccess"), severity: "success" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      const duplicate =
        /already exists|conditional(?:check| request)|duplicate|conflict/i.test(
          detail,
        );
      setMessage({
        text: duplicate
          ? t("coupons.createFailedDuplicate")
          : t("coupons.createFailed"),
        severity: "error",
      });
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader title={t("coupons.add")} />
      {missingFieldsDialog}
      <AdminSuccessDialog
        open={message?.severity === "success"}
        message={message?.text ?? ""}
        onConfirm={() => {
          const nextLocale = storefrontLocaleFromPathname(
            window.location.pathname,
          );
          router.push(adminHref(nextLocale, "/admin/coupons"));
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
          <CouponTips />
          <AdminFormSection title={t("products.basicInfoSection")}>
            <TextField
              select
              label={t("coupons.audience")}
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
            >
              <MenuItem value="PUBLIC">
                {t("coupons.audiencePublicCode")}
              </MenuItem>
              <MenuItem value="FIRST_ORDER">
                {t("coupons.audienceFirstOrderExclusive")}
              </MenuItem>
              <MenuItem value="ASSIGNED">
                {t("coupons.audienceAssignedUsers")}
              </MenuItem>
            </TextField>
            {audience === "ASSIGNED" && (
              <AllowedOwnersField
                value={allowedOwnersText}
                onChange={setAllowedOwnersText}
              />
            )}
            <Box>
              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
                <TextField
                  label={t("coupons.codeField")}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  required
                  fullWidth
                />
                <Button
                  type="button"
                  variant="outlined"
                  sx={{
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                    height: 32,
                    minHeight: 32,
                    py: 0,
                  }}
                  onClick={() => setCode(generateCouponCode())}
                >
                  {t("coupons.regenerate")}
                </Button>
              </Box>
              <FormHelperText sx={{ mx: 0, mt: 0.5 }}>
                {t("coupons.codeHelperAdd")}
              </FormHelperText>
            </Box>
            <CouponNameTemplatePicker
              value={nameTemplateId}
              onChange={setNameTemplateId}
              onApply={setNames}
            />
            <LocalizedTextField
              languages={contentLanguages}
              label={t("common.name")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
              helperText={t("coupons.nameHelper")}
            />
            <TextField
              select
              label={t("common.type")}
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <MenuItem value="FIXED_AMOUNT">{t("coupons.typeFixed")}</MenuItem>
              <MenuItem value="PERCENTAGE">
                {t("coupons.typePercentage")}
              </MenuItem>
            </TextField>
            <TextField
              label={t("coupons.faceValue")}
              type="number"
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
            />
            <TextField
              label={t("coupons.minOrderAmount")}
              type="number"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(Number(e.target.value))}
            />
            {type === "PERCENTAGE" && (
              <TextField
                label={t("coupons.maxDiscountOptional")}
                type="number"
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(Number(e.target.value))}
              />
            )}
            <AdminDateRangeField
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
            />
            <TextField
              label={t("coupons.usageLimitTotal")}
              type="number"
              value={usageLimit}
              onChange={(e) =>
                setUsageLimit(
                  e.target.value === "" ? "" : Number(e.target.value),
                )
              }
              helperText={t("coupons.usageLimitHelper")}
            />
            <TextField
              label={t("coupons.perUserLimit")}
              type="number"
              value={perUserLimit}
              onChange={(e) => setPerUserLimit(Number(e.target.value))}
              helperText={t("coupons.perUserLimitHelper")}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={stackableWithThreshold}
                  onChange={(e) => setStackableWithThreshold(e.target.checked)}
                />
              }
              label={t("coupons.stackableWithThreshold")}
            />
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
              disabled={loading || message?.severity === "success"}
            >
              {loading ? t("common.saving") : t("common.create")}
            </Button>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
