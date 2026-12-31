"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  getAdminTaxonomy,
  saveAdminBrandGroup,
} from "@/lib/admin/gen3Taxonomy";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect, useCallback } from "react";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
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

export default function EditBrandCategory() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const id = params?.id as string;
  const [names, setNames] = useState<Record<string, string>>({});
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const fetchCategory = useCallback(async () => {
    try {
      const data = await getAdminTaxonomy("brandGroups", id!);
      if (data) {
        const name =
          typeof data.name === "string" ? JSON.parse(data.name) : data.name;
        const description = data.description
          ? typeof data.description === "string"
            ? JSON.parse(data.description)
            : data.description
          : {};

        setNames(name || {});
        setDescriptions(description || {});
        setSortOrder(data.sortOrder || 0);
        setIsActive(data.isActive ?? true);
      }
    } catch (error) {
      console.error("Failed to load brand category:", error);
      setMessage(t("brands.fetchFailed"));
      setMessageSuccess(false);
    } finally {
      setFetchLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    if (id) {
      fetchCategory();
    }
  }, [id, fetchCategory]);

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

      await saveAdminBrandGroup(
        {
          name: JSON.stringify(nameData),
          description:
            Object.keys(descData).length > 0
              ? JSON.stringify(descData)
              : undefined,
          sortOrder,
          isActive,
        },
        id!,
      );

      setMessage(t("brands.categoryUpdateSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update brand category:", error);
      setMessage(t("brands.categoryUpdateFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  if (fetchLoading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("brands.editCategory")} />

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
                {loading ? t("common.saving") : t("common.save")}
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
