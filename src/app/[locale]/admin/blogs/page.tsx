"use client";

import { deleteAdminImages } from "@/lib/media/adminImageClient";
import {
  type AdminBlogPostListRow,
  getAdminBlogPost,
  deleteAdminBlogPost,
  listAdminBlogPosts,
} from "@/lib/admin/gen3Blog";
import { useState, useEffect, useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Box,
  Button,
  Chip,
  CircularProgress,
  Typography,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { Delete, Edit } from "@mui/icons-material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";
import AdminListPagination from "@/components/admin/AdminListPagination";
import {
  BLOG_POST_STATUS_LABELS,
  resolveBlogPostStatus,
} from "@/lib/blog/publish";
import {
  collectBlogPostImageKeys,
  omitLibraryAssetKeys,
} from "@/lib/blog/storageCleanup";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

const ITEMS_PER_PAGE = 50;

export default function BlogList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [posts, setPosts] = useState<Array<AdminBlogPostListRow>>([]);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  const loadPosts = useCallback(async (lang: string, pageNumber: number) => {
    setIsInitialLoading(true);
    try {
      const { data, total: count } = await listAdminBlogPosts(
        lang,
        (pageNumber - 1) * ITEMS_PER_PAGE,
        ITEMS_PER_PAGE,
      );
      if (data.length === 0 && pageNumber > 1) {
        setPage(pageNumber - 1);
        return;
      }
      setPosts(data);
      setTotal(count);
    } catch (error) {
      console.error("Failed to load blog posts:", error);
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  const postRowKey = (slug: string, language: string) => `${slug}:${language}`;

  const handleDelete = async (slug: string, language: string) => {
    if (deletingKey) return;
    if (!confirm(t("blogs.confirmDeletePost"))) return;

    const key = postRowKey(slug, language);
    setDeletingKey(key);
    setMessage("");

    try {
      const existing = await getAdminBlogPost(slug, language);
      const imageKeys = collectBlogPostImageKeys(existing ?? {});

      await deleteAdminBlogPost(slug, language);
      setDeletingKey(null);
      await loadPosts(language, page);
      setMessageSeverity("success");
      setMessage(t("blogs.deleteSuccess"));

      try {
        await deleteAdminImages(omitLibraryAssetKeys(imageKeys));
      } catch (cleanupError) {
        console.error("Failed to clean up blog post assets:", cleanupError);
      }
    } catch (error) {
      console.error("Failed to delete blog post:", error);
      setDeletingKey(null);
      setMessageSeverity("error");
      setMessage(t("blogs.deleteFailed"));
    }
  };

  useEffect(() => {
    void loadPosts(currentLang, page);
  }, [currentLang, page, loadPosts]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("blogs.title")}
        actions={
          <AdminNavButton href="/blogs/add">
            {t("blogs.addPostBtn")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle
            value={currentLang}
            onChange={(lang) => {
              setCurrentLang(lang);
              setPage(1);
            }}
          />
        </Box>

        {isInitialLoading ? (
          <AdminLoading variant="section" />
        ) : (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t("common.title")}</TableCell>
                    <TableCell>{t("common.slug")}</TableCell>
                    <TableCell>{t("common.status")}</TableCell>
                    <TableCell>{t("blogs.views")}</TableCell>
                    <TableCell>{t("blogs.publishedAt")}</TableCell>
                    <TableCell align="right">{t("common.actions")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {posts.map((post) => {
                    const status = resolveBlogPostStatus(post);
                    const statusMeta = BLOG_POST_STATUS_LABELS[status];

                    return (
                      <TableRow key={`${post.slug}:${post.language}`}>
                        <TableCell sx={{ maxWidth: 320 }}>
                          <Typography
                            variant="body2"
                            sx={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={post.title ?? undefined}
                          >
                            {post.title}
                          </Typography>
                        </TableCell>
                        <TableCell>{post.slug}</TableCell>
                        <TableCell>
                          <Box
                            sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}
                          >
                            <Chip
                              label={t(`blogs.status.${statusMeta.labelKey}`)}
                              color={statusMeta.color}
                              size="small"
                            />
                          </Box>
                        </TableCell>
                        <TableCell>{post.viewCount || 0}</TableCell>
                        <TableCell>
                          {post.publishedAt
                            ? formatAdminDate(post.publishedAt, adminLang)
                            : "-"}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <AdminNavIconButton
                            href={`/blogs/edit/${encodeURIComponent(post.slug!)}/${post.language}`}
                            size="small"
                            aria-label={t("common.edit")}
                          >
                            <Edit fontSize="small" />
                          </AdminNavIconButton>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={Boolean(deletingKey)}
                            aria-label={
                              deletingKey ===
                              postRowKey(post.slug!, post.language!)
                                ? t("blogs.deleting")
                                : t("common.delete")
                            }
                            onClick={() =>
                              handleDelete(post.slug!, post.language!)
                            }
                          >
                            {deletingKey ===
                            postRowKey(post.slug!, post.language!) ? (
                              <CircularProgress size={16} color="inherit" />
                            ) : (
                              <Delete fontSize="small" />
                            )}
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            {posts.length === 0 && (
              <Typography
                color="text.secondary"
                sx={{ py: 2, textAlign: "center" }}
              >
                {t("blogs.noPosts")}
              </Typography>
            )}

            <AdminListPagination
              page={page}
              pageSize={ITEMS_PER_PAGE}
              total={total}
              disabled={isInitialLoading}
              onPageChange={setPage}
            />
          </>
        )}
      </Paper>
      <Dialog
        open={Boolean(message)}
        onClose={() => setMessage("")}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <Alert severity={messageSeverity}>{message}</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMessage("")}>{t("common.close")}</Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
