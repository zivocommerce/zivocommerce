"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { saveAdminBrandGroup } from "@/lib/admin/gen3Taxonomy";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState } from "react";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  Box,
  TextField,
  Button,
  FormControlLabel,
  Switch,
} from "@mui/material";

import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { useTranslations } from "next-intl";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function AddBrandCategory() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [names, setNames] = useState<Record<string, string>>({});
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("brands.categoryName"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v),
      );
      const descData = Object.fromEntries(
        Object.entries(descriptions).filter(([, v]) => v),
      );

      await saveAdminBrandGroup({
        name: JSON.stringify(nameData),
        description:
          Object.keys(descData).length > 0
            ? JSON.stringify(descData)
            : undefined,
        sortOrder,
        isActive,
      });

      setMessage(t("brands.categoryAddSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to create brand category:", error);
      setMessage(t("brands.categoryCreateFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("brands.addCategory")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/brands/categories"));
        }}
      />

      <>
        {message && !messageSuccess && (
          <AdminErrorDialog message={message} onClose={() => setMessage("")} />
        )}

        <Box
          component="form"
          className="admin-form"
          noValidate
          onSubmit={handleSubmit}
        >
          <AdminFormSection title={t("products.basicInfoSection")}>
            <LocalizedTextField
              languages={contentLanguages}
              label={t("brands.categoryName")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
            />

            <LocalizedTextField
              languages={contentLanguages}
              label={t("brands.categoryDescription")}
              values={descriptions}
              onChange={setDescriptions}
              multiline
              rows={3}
            />

            <TextField
              label={t("brands.sortWeight")}
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              fullWidth
              helperText={t("brands.sortWeightHelper")}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("brands.activeStatus")}
            />

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={loading || messageSuccess}
              >
                {loading ? t("brands.adding") : t("brands.addCategory")}
              </Button>
              <Button
                variant="outlined"
                onClick={() =>
                  router.push(adminHref(locale, "/admin/brands/categories"))
                }
              >
                {t("common.cancel")}
              </Button>
            </Box>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
