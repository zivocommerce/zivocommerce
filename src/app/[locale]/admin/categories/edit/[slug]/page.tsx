"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  type AdminCategory,
  listAdminTaxonomy,
  getAdminTaxonomy,
  saveAdminCategory,
} from "@/lib/admin/gen3Taxonomy";
import { getCdnImageUrl } from "@/utils/cdn";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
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
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  Box,
  TextField,
  Button,
  Avatar,
  MenuItem,
  Switch,
  FormControlLabel,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { useTranslations } from "next-intl";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function EditCategory() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const categorySlug = params?.slug as string;
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [parentSlug, setParentSlug] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [existingImage, setExistingImage] = useState<string>("");
  const [existingImageKey, setExistingImageKey] = useState<string>("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [returnPolicy, setReturnPolicy] =
    useState<AdminCategory["returnPolicy"]>("STANDARD");
  const [categories, setCategories] = useState<Array<AdminCategory>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const loadCategories = useCallback(async () => {
    try {
      const data = await listAdminTaxonomy("categories");
      setCategories(data.filter((c) => c.slug !== categorySlug));
    } catch (error) {
      console.error("Failed to load categories:", error);
    }
  }, [categorySlug]);

  const loadCategory = useCallback(async () => {
    try {
      const data = await getAdminTaxonomy("categories", categorySlug);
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
        setSeoTitles(seoTitleObj || {});
        setSeoDescriptions(seoDescObj || {});
        setParentSlug(data.parentSlug || "");
        setSortOrder(data.sortOrder || 0);
        setIsActive(data.isActive ?? true);
        setReturnPolicy(
          data.returnPolicy === "NOT_RETURNABLE"
            ? "NOT_RETURNABLE"
            : "STANDARD",
        );

        if (data.imageKey) {
          setExistingImageKey(data.imageKey);
          setExistingImage(getCdnImageUrl(data.imageKey, data.slug));
        }
      }
    } catch (error) {
      console.error("Failed to load category:", error);
      setMessage(t("categories.loadFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
    }
  }, [categorySlug, t]);

  useEffect(() => {
    loadCategories();
    loadCategory();
  }, [loadCategories, loadCategory]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("categories.name"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!slug.trim()) missing.push(t("categories.slugLabel"));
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

      let imageKey = existingImageKey;
      if (image) {
        imageKey = await uploadAdminImage(image, "zivo-gallery/groups");
      }

      await saveAdminCategory(
        {
          slug: categorySlug,
          name: JSON.stringify(nameData),
          description:
            Object.keys(descData).length > 0
              ? JSON.stringify(descData)
              : undefined,
          parentSlug: parentSlug || undefined,
          imageKey,
          sortOrder,
          isActive,
          returnPolicy,
          seoTitle:
            Object.keys(seoTitleData).length > 0
              ? JSON.stringify(seoTitleData)
              : undefined,
          seoDescription:
            Object.keys(seoDescData).length > 0
              ? JSON.stringify(seoDescData)
              : undefined,
        },
        true,
      );

      setMessage(t("categories.updateSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update category:", error);
      setMessage(t("categories.updateFailed"));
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
      <AdminPageHeader title={t("categories.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/categories"));
        }}
      />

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
            label={t("categories.name")}
            values={names}
            onChange={setNames}
            requiredLang={getPrimaryContentLanguage()}
          />

          <TextField
            label={t("categories.slugLabel")}
            value={slug}
            required
            fullWidth
            disabled
            helperText={t("categories.slugLockedHelper")}
          />

          <TextField
            select
            label={t("categories.parentCategory")}
            value={parentSlug}
            onChange={(e) => setParentSlug(e.target.value)}
            fullWidth
          >
            <MenuItem value="">{t("categories.noParent")}</MenuItem>
            {categories.map((cat) => {
              const nameObj =
                typeof cat.name === "string" ? JSON.parse(cat.name) : cat.name;
              return (
                <MenuItem key={cat.slug} value={cat.slug}>
                  {nameObj?.en || nameObj?.zh || cat.slug}
                </MenuItem>
              );
            })}
          </TextField>

          <TextField
            select
            label={t("categories.returnPolicy")}
            value={returnPolicy}
            onChange={(e) =>
              setReturnPolicy(
                e.target.value === "NOT_RETURNABLE"
                  ? "NOT_RETURNABLE"
                  : "STANDARD",
              )
            }
            fullWidth
            helperText={t("categories.returnPolicyHelper")}
          >
            <MenuItem value="STANDARD">
              {t("categories.returnStandard")}
            </MenuItem>
            <MenuItem value="NOT_RETURNABLE">
              {t("categories.returnNotReturnable")}
            </MenuItem>
          </TextField>

          <TextField
            label={t("categories.sortOrder")}
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            fullWidth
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

          <LocalizedTextField
            languages={contentLanguages}
            label={t("categories.description")}
            values={descriptions}
            onChange={setDescriptions}
            multiline
            rows={2}
          />
        </AdminFormSection>

        <AdminFormSection title={t("categories.categoryImage")}>
          <Button
            component="label"
            variant="outlined"
            startIcon={<CloudUpload />}
          >
            {t("categories.uploadImage")}
            <input
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageChange}
            />
          </Button>
          {(imagePreview || existingImage) && (
            <Avatar
              src={imagePreview || existingImage}
              sx={{ width: 80, height: 80 }}
              variant="rounded"
            />
          )}
        </AdminFormSection>

        <AdminFormSection title={t("products.seoSection")}>
          <LocalizedTextField
            languages={contentLanguages}
            label={t("products.seoTitle")}
            values={seoTitles}
            onChange={setSeoTitles}
          />

          <LocalizedTextField
            languages={contentLanguages}
            label={t("products.seoDescription")}
            values={seoDescriptions}
            onChange={setSeoDescriptions}
            multiline
            rows={2}
          />
        </AdminFormSection>

        <Box className="admin-form-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={saving || messageSuccess}
          >
            {saving ? t("common.saving") : t("common.save")}
          </Button>
          <Button
            variant="outlined"
            onClick={() => router.push(adminHref(locale, "/admin/categories"))}
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Box>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
