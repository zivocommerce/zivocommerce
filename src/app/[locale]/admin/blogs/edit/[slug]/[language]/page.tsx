"use client";

import { richTextProblems } from "@/lib/richText/policy";
import {
  uploadAdminImage,
  deleteAdminImages,
} from "@/lib/media/adminImageClient";
import {
  type AdminBlogCategory,
  listAdminBlogCategories,
  getAdminBlogPost,
  saveAdminBlogPost,
} from "@/lib/admin/gen3Blog";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { getPrimaryContentLanguage } from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";

import { useState, useEffect, useCallback } from "react";
import { useRichTextEditor } from "@/hooks/useRichTextEditor";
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
import { getCdnImageUrl } from "@/utils/cdn";
import {
  expandRichTextImageSrcsToCdn,
  stripCdnFromRichTextImageSrcs,
} from "@/lib/admin/richTextImageUrls";

import {
  resolveSavePublishState,
  toDatetimeLocalValue,
} from "@/lib/blog/publish";
import { formatTagsForInput, parseTagsInput } from "@/lib/admin/blogTags";
import {
  collectBlogPostImageKeys,
  diffRemovedImageKeys,
  omitLibraryAssetKeys,
} from "@/lib/blog/storageCleanup";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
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

export default function EditBlog() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const slug = decodeURIComponent((params?.slug as string) ?? "");
  const language = (params?.language as string) ?? getPrimaryContentLanguage();
  const [title, setTitle] = useState("");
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
  const [existingCoverImage, setExistingCoverImage] = useState<string>("");
  const [existingCoverImageKey, setExistingCoverImageKey] =
    useState<string>("");
  const [originalCoverImageKey, setOriginalCoverImageKey] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [publishAt, setPublishAt] = useState("");
  const [existingPublishedAt, setExistingPublishedAt] = useState<string | null>(
    null,
  );
  const [tagsInput, setTagsInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageStatus, setMessageStatus] = useState<
    "loadError" | "saveError" | "success"
  >("saveError");
  const messageSuccess = messageStatus === "success";
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const loadCategories = useCallback(async () => {
    try {
      const data = await listAdminBlogCategories();
      setCategories(data);
    } catch (error) {
      console.error("Failed to load blog categories:", error);
    }
  }, []);

  const loadBlog = useCallback(async () => {
    try {
      const data = await getAdminBlogPost(slug, language);
      if (data) {
        setTitle(data.title || "");

        const rawContent = data.content || "";
        setOriginalContent(rawContent);
        setOriginalCoverImageKey(data.coverImageKey || "");

        setContent(expandRichTextImageSrcsToCdn(rawContent));

        setExcerpt(data.excerpt || "");
        setCategoryId(data.categoryId || "");
        setSeoTitle(data.seoTitle || "");
        setSeoDescription(data.seoDescription || "");
        setIsPublished(data.isPublished ?? false);
        setExistingPublishedAt(data.publishedAt ?? null);
        setPublishAt(toDatetimeLocalValue(data.publishedAt));
        setTagsInput(formatTagsForInput(data.tags));

        if (data.coverImageKey) {
          setExistingCoverImageKey(data.coverImageKey);
          setExistingCoverImage(getCdnImageUrl(data.coverImageKey, data.title));
        }
      }
    } catch (error) {
      console.error("Failed to load blog post:", error);
      setMessageStatus("loadError");
      setMessage(t("blogs.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [slug, language, t]);

  useEffect(() => {
    loadCategories();
    loadBlog();
  }, [loadCategories, loadBlog]);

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
      setMessageStatus("saveError");
      setMessage(t("richText.restricted", { issues }));
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      let coverImageKey = existingCoverImageKey;
      if (coverImage) {
        coverImageKey = await uploadAdminImage(
          coverImage,
          "zivo-gallery/notes",
        );
      }

      const contentToSave = stripCdnFromRichTextImageSrcs(content);

      const { isPublished: publishFlag, publishedAt } = resolveSavePublishState(
        {
          wantsPublish: isPublished,
          publishAtLocal: publishAt,
          existingPublishedAt,
        },
      );

      await saveAdminBlogPost(
        {
          slug,
          language,
          title,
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
        false,
      );

      const usedKeys = collectBlogPostImageKeys({
        coverImageKey,
        content: contentToSave,
      });
      const keysToDelete = new Set(
        diffRemovedImageKeys(
          collectBlogPostImageKeys({
            coverImageKey: originalCoverImageKey,
            content: originalContent,
          }),
          usedKeys,
        ),
      );
      for (const key of diffRemovedImageKeys(
        getSessionUploadedKeys(),
        usedKeys,
      )) {
        keysToDelete.add(key);
      }
      await deleteAdminImages(omitLibraryAssetKeys(keysToDelete));
      clearSessionUploadedKeys();

      setMessage(t("blogs.updateSuccess"));
      setMessageStatus("success");
    } catch (error) {
      console.error("Failed to update blog post:", error);
      setMessage(t("blogs.updateFailed"));
      setMessageStatus("saveError");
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
      <AdminPageHeader title={t("blogs.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/blogs"));
        }}
      />

      <>
        {message && !messageSuccess && (
          <AdminErrorDialog
            title={
              messageStatus === "loadError"
                ? t("common.loadFailed")
                : t("common.saveFailed")
            }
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
                required
                fullWidth
                disabled
                helperText={t("blogs.form.slugReadonlyHint")}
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
              fullWidth
              disabled
              helperText={t("blogs.form.slugReadonlyHint")}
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
              {(coverImagePreview || existingCoverImage) && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={coverImagePreview || existingCoverImage}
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
                          toDatetimeLocalValue(
                            existingPublishedAt ?? new Date().toISOString(),
                          ),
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
                    ? t("blogs.form.publishAtHintPublished")
                    : t("blogs.form.publishAtHintDraft")
                }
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
                onClick={() => router.push(adminHref(locale, "/admin/blogs"))}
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
