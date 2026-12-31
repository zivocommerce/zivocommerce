"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { getAdminTaxonomy, saveAdminTag } from "@/lib/admin/gen3Taxonomy";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect } from "react";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import { Typography, Box, TextField, Button } from "@mui/material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { useTranslations } from "next-intl";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function EditTag() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const { locale, slug: tagSlug } = useParams<{
    locale: string;
    slug: string;
  }>();
  const router = useRouter();
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [color, setColor] = useState("#ea580c");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    const loadTag = async () => {
      if (!tagSlug) {
        setMessage(t("tags.invalidSlug"));
        setMessageSuccess(false);
        setLoading(false);
        return;
      }
      try {
        const data = await getAdminTaxonomy("tags", tagSlug);
        if (data) {
          const nameObj =
            typeof data.name === "string" ? JSON.parse(data.name) : data.name;
          const descObj = data.description
            ? typeof data.description === "string"
              ? JSON.parse(data.description)
              : data.description
            : {};
          const seoTitleObj = data.seoTitle
            ? typeof data.seoTitle === "string"
              ? JSON.parse(data.seoTitle)
              : data.seoTitle
            : {};
          const seoDescObj = data.seoDescription
            ? typeof data.seoDescription === "string"
              ? JSON.parse(data.seoDescription)
              : data.seoDescription
            : {};
          setNames(nameObj || {});
          setSlug(data.slug || "");
          setDescriptions(descObj || {});
          setColor(data.color || "#ea580c");
          setSortOrder(data.sortOrder || 0);
          setIsActive(data.isActive ?? true);
          setSeoTitles(seoTitleObj || {});
          setSeoDescriptions(seoDescObj || {});
        }
      } catch (error) {
        console.error("Failed to load tag:", error);
        setMessage(t("tags.loadFailed"));
        setMessageSuccess(false);
      } finally {
        setLoading(false);
      }
    };
    loadTag();
  }, [tagSlug, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("tags.name"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!slug.trim()) missing.push(t("tags.slugLabel"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v),
      );
      const descData = Object.fromEntries(
        Object.entries(descriptions).filter(([, v]) => v),
      );
      const seoTitleData = Object.fromEntries(
        Object.entries(seoTitles).filter(([, v]) => v),
      );
      const seoDescData = Object.fromEntries(
        Object.entries(seoDescriptions).filter(([, v]) => v),
      );

      await saveAdminTag(
        {
          slug: tagSlug,
          name: JSON.stringify(nameData),
          description:
            Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
          color: color || null,
          sortOrder,
          isActive,
          seoTitle:
            Object.keys(seoTitleData).length > 0
              ? JSON.stringify(seoTitleData)
              : null,
          seoDescription:
            Object.keys(seoDescData).length > 0
              ? JSON.stringify(seoDescData)
              : null,
        },
        true,
      );

      setMessage(t("tags.updateSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update tag:", error);
      setMessage(t("tags.updateFailed"));
      setMessageSuccess(false);
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  if (loading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("tags.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/tags"));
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
              label={t("tags.name")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
            />

            <TextField
              label={t("tags.slugLabel")}
              value={slug}
              required
              fullWidth
              disabled
              helperText={t("tags.slugLockedHelper")}
            />

            <LocalizedTextField
              languages={contentLanguages}
              label={t("tags.description")}
              values={descriptions}
              onChange={setDescriptions}
              multiline
              rows={2}
            />

            <TextField
              label={t("tags.color")}
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              fullWidth
              helperText={t("tags.colorHelper")}
            />

            <TextField
              label={t("tags.sortWeight")}
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              fullWidth
              helperText={t("tags.sortWeightHelper")}
            />

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Typography variant="subtitle2">
                {t("tags.seoSettings")}
              </Typography>
              <LocalizedTextField
                languages={contentLanguages}
                label={t("tags.seoTitle")}
                values={seoTitles}
                onChange={setSeoTitles}
              />
              <LocalizedTextField
                languages={contentLanguages}
                label={t("tags.seoDescription")}
                values={seoDescriptions}
                onChange={setSeoDescriptions}
                multiline
                rows={2}
              />
            </Box>

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={saving || messageSuccess}
              >
                {saving ? t("common.saving") : t("common.save")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => router.push(adminHref(locale, "/admin/tags"))}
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
