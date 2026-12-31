"use client";
import {
  formatAdminImportMessage,
  importSeverity,
  type ReportImport,
} from "@/lib/admin/formatAdminImportMessage";

import { isSvgFile, richTextProblems } from "@/lib/richText/policy";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useEnabledLocales } from "@/components/EnabledLocalesProvider";
import {
  buildEnabledImportLanguageSet,
  isEnabledImportLanguage,
} from "@/lib/i18n/enabledImportLanguages";
import FolderImportControls from "./FolderImportControls";
import {
  getAdminBlogPost,
  listAdminBlogCategories,
  listAdminBlogPostSlugs,
  saveAdminBlogPost,
} from "@/lib/admin/gen3Blog";
import {
  deleteAdminImages,
  uploadAdminImage,
} from "@/lib/media/adminImageClient";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { resolveBlogPostImportFields } from "@/lib/admin/blogPostImportUpdate";
import { buildBlogPostKey, buildBlogPostKeySet } from "@/utils/testImportDedup";

import {
  OfficialImageCommitError,
  OfficialImagesMissingError,
  collectBlogPostImageFilenames,
  collectDetailContentImageFilenames,
  isBlogPostImageForSlug,
  rewriteHtmlImageSrcs,
} from "@/utils/officialImportHelpers";
import { useOfficialImportSelectionCount } from "@/hooks/useOfficialImportSelectionCount";
import { formatImportSelectionStatus } from "@/lib/admin/formatImportSelectionStatus";
import {
  formatOfficialPackValidationMessage,
  validateOfficialPack,
} from "@/utils/validateOfficialPack";

interface BlogPostImportSectionProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

type BlogPostData = {
  title?: string;
  slug?: string;
  language?: string;
  content?: string;
  excerpt?: string;
  categorySlug?: string;
  coverImage?: string;
  tags?: string[];
  isPublished?: boolean;
  publishedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
};

function resolveBlogPostImageFile(
  slug: string,
  imageName: string,
  imgs: File[],
): File | undefined {
  for (const file of imgs) {
    if (file.name !== imageName) continue;
    if (isBlogPostImageForSlug(file.webkitRelativePath, slug)) {
      return file;
    }
  }
  return undefined;
}

async function uploadBlogPostImages(
  slug: string,
  imageNames: string[],
  imgs: File[],
): Promise<Map<string, string>> {
  const filenameToKey = new Map<string, string>();
  const uploadedPaths: string[] = [];

  try {
    for (const imageName of imageNames) {
      const imageFile = resolveBlogPostImageFile(slug, imageName, imgs);
      if (!imageFile) {
        throw new OfficialImagesMissingError([imageName]);
      }

      let key: string;
      try {
        key = await uploadAdminImage(imageFile, "zivo-gallery/notes");
      } catch (error) {
        console.error("Blog image upload failed:", error);
        throw new OfficialImageCommitError(imageName);
      }
      uploadedPaths.push(key);
      filenameToKey.set(imageName, key);
    }
    return filenameToKey;
  } catch (error) {
    await deleteAdminImages(uploadedPaths);
    throw error;
  }
}

/** data.json or per-locale splits such as data_en.json, data_zh.json */
const BLOG_POST_DATA_FILE = /^data(?:_[\w-]+)?\.json$/i;

function normalizePosts(data: unknown): BlogPostData[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === "object") {
    return [data as BlogPostData];
  }
  return [];
}

function isArticleDataFile(file: File): boolean {
  const inImg =
    file.webkitRelativePath.includes("/img/") ||
    file.webkitRelativePath.includes("\\img\\");
  return !inImg && BLOG_POST_DATA_FILE.test(file.name);
}

async function loadPostsFromDataFiles(
  dataFiles: File[],
): Promise<BlogPostData[]> {
  const perLangFiles = dataFiles.filter((f) =>
    /^data_[\w-]+\.json$/i.test(f.name),
  );
  const filesToRead =
    perLangFiles.length > 0
      ? perLangFiles
      : dataFiles.filter((f) => f.name === "data.json");

  if (filesToRead.length === 0) {
    return [];
  }

  const posts: BlogPostData[] = [];
  for (const file of filesToRead) {
    const parsed = JSON.parse(await file.text());
    posts.push(...normalizePosts(parsed));
  }
  return posts;
}

export default function BlogPostImportSection({
  loading,
  onLoadingChange,
  onMessage,
  onProgress,
}: BlogPostImportSectionProps) {
  const t = useTranslations("admin");
  const enabledLocales = useEnabledLocales();
  const allowedLanguages = useMemo(
    () => buildEnabledImportLanguageSet(enabledLocales),
    [enabledLocales],
  );
  const [folder, setFolder] = useState<FileList | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const selectedCount = useOfficialImportSelectionCount(
    folder,
    "blogPostFolders",
  );

  const handleImport = async () => {
    onLoadingChange(true);
    onMessage("", "info");
    onProgress(0);

    try {
      if (!folder || folder.length === 0) {
        onMessage(t("system.import.blogPost.selectFolder"), "warning");
        return;
      }

      const packCheck = await validateOfficialPack(folder, "blogPosts");
      if (!packCheck.ok) {
        onMessage(
          formatOfficialPackValidationMessage(t, packCheck.error),
          "warning",
        );
        return;
      }

      const dataFiles: File[] = [];
      const imgs: File[] = [];

      for (const file of Array.from(folder)) {
        if (isArticleDataFile(file)) {
          dataFiles.push(file);
        } else if (
          file.webkitRelativePath.includes("/img/") ||
          file.webkitRelativePath.includes("\\img\\")
        ) {
          imgs.push(file);
        }
      }

      const posts = await loadPostsFromDataFiles(dataFiles);
      if (posts.length === 0) {
        onMessage(t("system.import.blogPost.noDataJson"), "warning");
        return;
      }

      const languages = new Set(
        posts
          .map((post) => post.language?.trim())
          .filter(
            (language): language is string =>
              Boolean(language) &&
              isEnabledImportLanguage(language, allowedLanguages),
          ),
      );
      const [categories, existingByLanguage] = await Promise.all([
        listAdminBlogCategories(),
        Promise.all([...languages].map(listAdminBlogPostSlugs)),
      ]);
      const categoryBySlug = new Map(
        categories.map((category) => [category.slug, category]),
      );
      const existingPosts = existingByLanguage.flat();
      const existingKeys = buildBlogPostKeySet(existingPosts);

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      let languageSkipped = 0;
      let coversUploaded = 0;
      const failed: string[] = [];

      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        const slug = post.slug?.trim();
        const language = post.language?.trim();
        let uploadedPaths: string[] = [];
        let saveAttempted = false;

        try {
          if (!slug || !language) {
            skipped++;
            onProgress(Math.round(((i + 1) / posts.length) * 100));
            continue;
          }

          if (!isEnabledImportLanguage(language, allowedLanguages)) {
            languageSkipped++;
            onProgress(Math.round(((i + 1) / posts.length) * 100));
            continue;
          }

          const postKey = buildBlogPostKey(slug, language);
          const alreadyExists = existingKeys.has(postKey);
          if (alreadyExists && !updateExisting) {
            skipped++;
            onProgress(Math.round(((i + 1) / posts.length) * 100));
            continue;
          }

          const issues = richTextProblems(post.content);
          const cover = post.coverImage?.trim();
          if (issues || (cover && isSvgFile(cover))) {
            const problem = issues
              ? t("richText.restricted", { issues })
              : t("richText.svgFile", { name: cover ?? "" });
            failed.push(slug + " (" + language + ") " + problem);
            onProgress(Math.round(((i + 1) / posts.length) * 100));
            continue;
          }

          const category = categoryBySlug.get(post.categorySlug?.trim() || "");
          if (!category?.id) {
            failed.push(
              t("system.import.blogPost.categoryNotFound", {
                slug,
                language,
                categorySlug: post.categorySlug ?? "",
              }),
            );
            onProgress(Math.round(((i + 1) / posts.length) * 100));
            continue;
          }

          let coverImageKey: string | undefined;
          const imageNames = collectBlogPostImageFilenames(
            post.coverImage,
            post.content,
          );
          const missing = imageNames.filter(
            (imageName) => !resolveBlogPostImageFile(slug, imageName, imgs),
          );
          if (missing.length > 0) {
            throw new OfficialImagesMissingError(missing);
          }
          const filenameToKey = await uploadBlogPostImages(
            slug,
            imageNames,
            imgs,
          );
          uploadedPaths = [...filenameToKey.values()];
          const coverImageName = post.coverImage?.trim();
          if (coverImageName) {
            const coverBare =
              decodeURIComponent(
                coverImageName.split("/").pop()?.split("?")[0] ||
                  coverImageName,
              ).trim() || coverImageName;
            coverImageKey =
              filenameToKey.get(coverImageName) ?? filenameToKey.get(coverBare);
            if (!coverImageKey) {
              throw new OfficialImagesMissingError([coverBare]);
            }
          }

          const content = rewriteHtmlImageSrcs(
            post.content ?? "",
            filenameToKey,
          );
          const unresolvedContentImages =
            collectDetailContentImageFilenames(content);
          if (unresolvedContentImages.length > 0) {
            throw new OfficialImagesMissingError(unresolvedContentImages);
          }

          const currentPost = alreadyExists
            ? await getAdminBlogPost(slug, language)
            : null;
          const fields = resolveBlogPostImportFields({
            alreadyExists,
            post,
            current: currentPost,
            coverImageKey,
          });
          saveAttempted = true;
          await saveAdminBlogPost(
            {
              title: post.title ?? "",
              slug,
              language,
              content,
              excerpt: fields.excerpt,
              categoryId: category.id,
              tags: fields.tags,
              isPublished: fields.isPublished,
              publishedAt: fields.publishedAt,
              seoTitle: fields.seoTitle,
              seoDescription: fields.seoDescription,
              coverImageKey: fields.coverImageKey,
            },
            !alreadyExists,
          );

          existingKeys.add(postKey);
          coversUploaded += filenameToKey.size;
          if (alreadyExists) updated++;
          else imported++;
        } catch (postError) {
          console.error(
            `Blog post import failed [${slug}/${language}]:`,
            postError,
          );
          if (uploadedPaths.length > 0) {
            try {
              const current =
                saveAttempted && slug && language
                  ? await getAdminBlogPost(slug, language)
                  : null;
              await deleteAdminImages(
                uploadedPaths.filter(
                  (key) =>
                    current?.coverImageKey !== key &&
                    !current?.content.includes(key),
                ),
              );
            } catch (lookupError) {
              console.error("Could not confirm blog image usage:", lookupError);
            }
          }
          const label = `${slug || t("system.import.itemIndex", { index: i + 1 })}(${language || "?"})`;
          failed.push(
            postError instanceof OfficialImagesMissingError
              ? t("system.import.validation.imagesNotReady", {
                  name: label,
                  images: postError.images.join(", "),
                })
              : postError instanceof OfficialImageCommitError
                ? t("system.import.validation.imageNotConfirmed", {
                    name: label,
                    image: postError.imageName,
                  })
                : label,
          );
        }

        onProgress(Math.round(((i + 1) / posts.length) * 100));
      }

      const coverHint =
        coversUploaded > 0
          ? t("system.import.blogPost.coversUploaded", {
              count: coversUploaded,
            })
          : "";

      const languageNote =
        languageSkipped > 0
          ? t("system.import.languageSkipped", { count: languageSkipped })
          : "";

      if (failed.length > 0) {
        onMessage(
          t("system.import.blogPost.partialFailed", {
            imported,
            updated,
            skipped,
            failed: failed.length,
            names: failed.join(", "),
          }) +
            coverHint +
            languageNote,
          importSeverity(imported, failed.length, languageNote ? 1 : 0),
        );
      } else {
        onMessage(
          `${formatAdminImportMessage(t, "blogPosts", { imported, skipped, updated })}${coverHint}${languageNote}`,
          importSeverity(
            imported + updated,
            failed.length,
            languageNote ? 1 : 0,
          ),
        );
      }

      if (imported > 0 || updated > 0) {
        await revalidateStorefront("blog");
      }

      setFolder(null);
    } catch (error) {
      console.error("Blog post import failed:", error);
      onMessage(
        t("system.import.importFailed", {
          error:
            error instanceof Error ? error.message : t("common.pleaseRetry"),
        }),
        "error",
      );
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <FolderImportControls
      folder={folder}
      onFolderSelect={setFolder}
      onImport={handleImport}
      loading={loading}
      folderLabel={t("system.import.folders.blogPosts")}
      importLabel={t("system.import.startImport")}
      hint={t("system.import.hints.blogPosts")}
      showUpdateExisting
      updateExisting={updateExisting}
      onUpdateExistingChange={setUpdateExisting}
      statusText={
        folder
          ? formatImportSelectionStatus(t, "blogPosts", selectedCount)
          : undefined
      }
    />
  );
}
