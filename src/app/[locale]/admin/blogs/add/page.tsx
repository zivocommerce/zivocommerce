"use client";

import { richTextProblems } from "@/lib/richText/policy";
import { stripCdnFromRichTextImageSrcs } from "@/lib/admin/richTextImageUrls";
import {
  uploadAdminImage,
  deleteAdminImages,
} from "@/lib/media/adminImageClient";
import {
  type AdminBlogCategory,
  listAdminBlogCategories,
  listAdminBlogPostSlugs,
  saveAdminBlogPost,
} from "@/lib/admin/gen3Blog";
import { getPrimaryContentLanguage } from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { useState, useEffect } from "react";
import { useRichTextEditor } from "@/hooks/useRichTextEditor";
import { generateSlug, ensureUniqueSlug } from "@/utils/slugGenerator";
import {
  Typography,
  Box,
  TextField,
  Button,
  MenuItem,
  FormControlLabel,
  Switch,
  Avatar,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";

import {
  resolveSavePublishState,
  toDatetimeLocalValue,
} from "@/lib/blog/publish";
import { parseTagsInput } from "@/lib/admin/blogTags";
import {
  collectBlogPostImageKeys,
  diffRemovedImageKeys,
  omitLibraryAssetKeys,
} from "@/lib/blog/storageCleanup";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import AdminBlogContentEditor from "@/components/admin/AdminBlogContentEditor";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function AddBlog() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [language, setLanguage] = useState(
    () => contentLanguages[0]?.code ?? getPrimaryContentLanguage(),
  );
  const [content, setContent] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const { uploadImage, getSessionUploadedKeys, clearSessionUploadedKeys } =
    useRichTextEditor({
      imagePathPrefix: "zivo-gallery/notes",
    });
  const [categoryId, setCategoryId] = useState("");
  const [categories, setCategories] = useState<Array<AdminBlogCategory>>([]);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverImagePreview, setCoverImagePreview] = useState<string>("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [publishAt, setPublishAt] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (
      contentLanguages.length > 0 &&
      !contentLanguages.some((lang) => lang.code === language)
    ) {
      setLanguage(contentLanguages[0].code);
    }
  }, [contentLanguages, language]);

  const loadCategories = async () => {
    try {
      const data = await listAdminBlogCategories();
      setCategories(data);
    } catch (error) {
      console.error("Failed to load blog categories:", error);
    }
  };

  const handleCoverImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverImage(file);
      setCoverImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!title.trim()) missing.push(t("common.title"));
    if (!content.trim()) missing.push(t("blogs.form.content"));
    if (!categoryId) missing.push(t("blogs.form.category"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    const issues = richTextProblems(content);
    if (issues) {
      setMessageSuccess(false);
      setMessage(t("richText.restricted", { issues }));
      return;
    }

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      const baseSlug = slug || generateSlug(title);
      const allPosts = await listAdminBlogPostSlugs(language);
      const finalSlug = ensureUniqueSlug(baseSlug, language, allPosts);

      let coverImageKey = undefined;
      if (coverImage) {
        coverImageKey = await uploadAdminImage(
          coverImage,
          "zivo-gallery/notes",
        );
      }

      // Convert CDN URLs back to storage keys before save
      const contentToSave = stripCdnFromRichTextImageSrcs(content);

      const { isPublished: publishFlag, publishedAt } = resolveSavePublishState(
        {
          wantsPublish: isPublished,
          publishAtLocal: publishAt,
          isNew: true,
        },
      );

      await saveAdminBlogPost(
        {
          title,
          slug: finalSlug,
          language,
          content: contentToSave,
          excerpt: excerpt || null,
          categoryId,
          coverImageKey: coverImageKey || null,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          isPublished: publishFlag,
          publishedAt,
          tags: parseTagsInput(tagsInput),
        },
        true,
      );

      const usedKeys = collectBlogPostImageKeys({
        coverImageKey,
        content: contentToSave,
      });
      await deleteAdminImages(
        omitLibraryAssetKeys(
          diffRemovedImageKeys(getSessionUploadedKeys(), usedKeys),
        ),
      );
      clearSessionUploadedKeys();

      setMessage(t("blogs.addSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to add blog post:", error);
      setMessage(t("blogs.addFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("blogs.add")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          const nextLocale = storefrontLocaleFromPathname(
            window.location.pathname,
          );
          router.push(adminHref(nextLocale, "/admin/blogs"));
        }}
      />

      <>
        {message && !messageSuccess && (
          <AdminErrorDialog
            title={t("common.saveFailed")}
            message={message}
            onClose={() => setMessage("")}
          />
        )}

        <Box
          component="form"
          className="admin-form"
          noValidate
          onSubmit={handleSubmit}
        >
          <AdminFormSection title={t("products.basicInfoSection")}>
            {contentLanguages.length > 1 ? (
              <TextField
                select
                label={t("blogs.form.language")}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                required
                fullWidth
              >
                {contentLanguages.map((lang) => (
                  <MenuItem key={lang.code} value={lang.code}>
                    {lang.flag} {lang.name}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}

            <TextField
              label={t("common.title")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              fullWidth
            />

            <TextField
              label={t("blogs.form.slug")}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              fullWidth
              helperText={t("blogs.form.slugAutoHint")}
            />

            <TextField
              select
              label={t("blogs.form.category")}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              fullWidth
            >
              <MenuItem value="">{t("blogs.form.selectCategory")}</MenuItem>
              {categories.map((cat) => {
                const nameObj =
                  typeof cat.name === "string"
                    ? JSON.parse(cat.name)
                    : cat.name;
                const hasChildren = categories.some(
                  (c) => c.parentId === cat.id,
                );
                return (
                  <MenuItem key={cat.id} value={cat.id} disabled={hasChildren}>
                    {nameObj?.en || cat.slug}
                    {hasChildren && t("blogs.form.hasChildren")}
                  </MenuItem>
                );
              })}
            </TextField>

            <TextField
              label={t("blogs.form.excerpt")}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              multiline
              rows={4}
              fullWidth
            />

            <Box>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                gutterBottom
              >
                {t("blogs.form.coverImage")}
              </Typography>
              <Button
                component="label"
                variant="outlined"
                startIcon={<CloudUpload />}
              >
                {t("blogs.form.uploadCover")}
                <input
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleCoverImageChange}
                />
              </Button>
              {coverImagePreview && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={coverImagePreview}
                    sx={{ width: 120, height: 120 }}
                    variant="rounded"
                  />
                </Box>
              )}
            </Box>

            <AdminBlogContentEditor
              language={language}
              content={content}
              onChange={setContent}
              onUploadImage={uploadImage}
              labels={{
                content: t("blogs.form.content"),
                edit: t("blogs.form.contentEdit"),
                html: t("blogs.form.contentHtml"),
                htmlHint: t("blogs.form.contentHtmlHint"),
                preview: t("blogs.form.contentPreview"),
                previewHint: t("blogs.form.contentPreviewHint"),
              }}
            />

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                {t("blogs.form.seoSettings")}
              </Typography>
              <TextField
                label={t("blogs.form.seoTitle")}
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
              />
              <TextField
                label={t("blogs.form.seoDescription")}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                multiline
                rows={2}
                fullWidth
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                {t("blogs.form.tags")}
              </Typography>
              <TextField
                label={t("blogs.form.tags")}
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                fullWidth
                sx={{ mb: 2 }}
                helperText={t("blogs.form.tagsHelper")}
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" gutterBottom>
                {t("blogs.form.publishSettings")}
              </Typography>
              <FormControlLabel
                control={
                  <Switch
                    checked={isPublished}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsPublished(checked);
                      if (checked && !publishAt) {
                        setPublishAt(
                          toDatetimeLocalValue(new Date().toISOString()),
                        );
                      }
                    }}
                  />
                }
                label={t("blogs.form.publish")}
                sx={{ mb: 1, display: "block" }}
              />
              <TextField
                label={t("blogs.form.publishAt")}
                type="datetime-local"
                value={publishAt}
                onChange={(e) => setPublishAt(e.target.value)}
                fullWidth
                disabled={!isPublished}
                slotProps={{ inputLabel: { shrink: true } }}
                helperText={
                  isPublished
                    ? t("blogs.form.publishAtHintAdd")
                    : t("blogs.form.publishAtHintDraft")
                }
              />
            </Box>

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={loading || messageSuccess}
              >
                {loading ? t("blogs.adding") : t("blogs.addPostBtn")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  const locale = storefrontLocaleFromPathname(
                    window.location.pathname,
                  );
                  router.push(adminHref(locale, "/admin/blogs"));
                }}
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
