"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { uploadAdminImage } from "@/lib/media/adminImageClient";
import {
  type AdminBlogCategory,
  listAdminBlogCategories,
  saveAdminBlogCategory,
} from "@/lib/admin/gen3Blog";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";

import { useState, useEffect } from "react";
import {
  Typography,
  Box,
  TextField,
  Button,
  MenuItem,
  Avatar,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import LocalizedTextField from "@/components/admin/LocalizedTextField";

import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function AddBlogCategory() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [parentId, setParentId] = useState("");
  const [categories, setCategories] = useState<Array<AdminBlogCategory>>([]);
  const [sortOrder, setSortOrder] = useState(0);
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    const loadCategories = async () => {
      const data = await listAdminBlogCategories();
      setCategories(data);
    };
    loadCategories();
  }, []);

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

    setLoading(true);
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

      const existing = categories.find((c) => c.fullPath === fullPath);
      if (existing) {
        setMessage(t("blogs.pathExists"));
        setMessageSuccess(false);
        setLoading(false);
        return;
      }

      let imageKey = undefined;
      if (image) {
        imageKey = await uploadAdminImage(image, "zivo-gallery/notegroups");
      }

      await saveAdminBlogCategory({
        name: JSON.stringify(nameData),
        slug,
        fullPath,
        description:
          Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
        parentId: parentId || null,
        imageKey,
        sortOrder,
        seoTitle:
          Object.keys(seoTitleData).length > 0
            ? JSON.stringify(seoTitleData)
            : null,
        seoDescription:
          Object.keys(seoDescData).length > 0
            ? JSON.stringify(seoDescData)
            : null,
      });

      setMessage(t("blogs.categoryAddSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to add category:", error);
      setMessage(t("blogs.categoryAddFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("blogs.addCategory")} />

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
              {imagePreview && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={imagePreview}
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
                disabled={loading || messageSuccess}
              >
                {loading ? t("blogs.adding") : t("blogs.addCategoryBtn")}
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
