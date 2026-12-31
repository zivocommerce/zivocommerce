"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { uploadAdminImage } from "@/lib/media/adminImageClient";
import {
  type AdminBlogCategory,
  listAdminBlogCategories,
  getAdminBlogCategory,
  saveAdminBlogCategory,
} from "@/lib/admin/gen3Blog";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";

import { useState, useEffect, useCallback } from "react";
import {
  Typography,
  Box,
  TextField,
  Button,
  MenuItem,
  Switch,
  FormControlLabel,
  Avatar,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import LocalizedTextField from "@/components/admin/LocalizedTextField";

import { getCdnImageUrl } from "@/utils/cdn";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function EditBlogCategory() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const id = params?.id as string;
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [parentId, setParentId] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [existingImage, setExistingImage] = useState<string>("");
  const [existingImageKey, setExistingImageKey] = useState<string>("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [categories, setCategories] = useState<Array<AdminBlogCategory>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const loadCategories = useCallback(async () => {
    try {
      const data = await listAdminBlogCategories();
      setCategories(data.filter((c) => c.id !== id));
    } catch (error) {
      console.error("Failed to load category:", error);
    }
  }, [id]);

  const loadCategory = useCallback(async () => {
    try {
      const data = await getAdminBlogCategory(id!);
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
        setParentId(data.parentId || "");
        setSortOrder(data.sortOrder || 0);
        setIsActive(data.isActive ?? true);

        if (data.imageKey) {
          setExistingImageKey(data.imageKey);
          setExistingImage(
            getCdnImageUrl(data.imageKey, "category", {
              width: 200,
              height: 200,
            }),
          );
        }
      }
    } catch (error) {
      console.error("Failed to load category:", error);
      setMessage(t("blogs.loadCategoryFailed"));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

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
          field: t("blogs.categoryForm.name"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!slug.trim()) missing.push(t("blogs.form.slug"));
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

      let fullPath = slug;
      if (parentId) {
        const parent = categories.find((c) => c.id === parentId);
        if (parent) {
          fullPath = `${parent.fullPath}/${slug}`;
        }
      }

      let imageKey = existingImageKey;
      if (image) {
        imageKey = await uploadAdminImage(image, "zivo-gallery/notegroups");
      }

      await saveAdminBlogCategory(
        {
          name: JSON.stringify(nameData),
          slug,
          fullPath,
          description:
            Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
          parentId: parentId || null,
          imageKey: imageKey || null,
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
        id!,
      );

      setMessage(t("blogs.categoryUpdateSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update category:", error);
      setMessage(t("blogs.categoryUpdateFailed"));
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
      <AdminPageHeader title={t("blogs.editCategory")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/blogs/categories"));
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
              label={t("blogs.categoryForm.name")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
            />

            <TextField
              label={t("blogs.form.slug")}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
              fullWidth
              helperText={t("blogs.categoryForm.slugHelper")}
            />

            <TextField
              select
              label={t("blogs.categoryForm.parent")}
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              fullWidth
              helperText={t("blogs.categoryForm.parentHelper")}
            >
              <MenuItem value="">{t("blogs.categoryForm.noParent")}</MenuItem>
              {categories.map((cat) => {
                const nameObj =
                  typeof cat.name === "string"
                    ? JSON.parse(cat.name)
                    : cat.name;
                return (
                  <MenuItem key={cat.id} value={cat.id}>
                    {nameObj?.en || cat.slug}
                  </MenuItem>
                );
              })}
            </TextField>

            <LocalizedTextField
              languages={contentLanguages}
              label={t("blogs.categoryForm.description")}
              values={descriptions}
              onChange={setDescriptions}
              multiline
              rows={2}
            />

            <Box>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                gutterBottom
              >
                {t("blogs.categoryForm.image")}
              </Typography>
              <Button
                component="label"
                variant="outlined"
                startIcon={<CloudUpload />}
              >
                {t("blogs.categoryForm.uploadImage")}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageChange}
                />
              </Button>
              {(imagePreview || existingImage) && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={imagePreview || existingImage}
                    sx={{ width: 80, height: 80 }}
                    variant="rounded"
                  />
                </Box>
              )}
            </Box>

            <TextField
              label={t("blogs.categoryForm.sortOrder")}
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              fullWidth
              helperText={t("blogs.categoryForm.sortOrderHelper")}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("blogs.categoryForm.enable")}
            />

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Typography variant="subtitle2">
                {t("blogs.form.seoSettings")}
              </Typography>
              <LocalizedTextField
                languages={contentLanguages}
                label={t("blogs.form.seoTitle")}
                values={seoTitles}
                onChange={setSeoTitles}
              />
              <LocalizedTextField
                languages={contentLanguages}
                label={t("blogs.form.seoDescription")}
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
                onClick={() =>
                  router.push(adminHref(locale, "/admin/blogs/categories"))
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
