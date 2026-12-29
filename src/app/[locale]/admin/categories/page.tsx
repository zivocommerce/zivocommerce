"use client";

import {
  type AdminCategory,
  listAdminTaxonomy,
  deleteAdminTaxonomy,
} from "@/lib/admin/gen3Taxonomy";

import { useState, useEffect, useCallback } from "react";
import { flushSync } from "react-dom";
import {
  Paper,
  IconButton,
  Avatar,
  Chip,
  Box,
  Button,
  Typography,
  CircularProgress,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { Delete, Edit } from "@mui/icons-material";
import { getCdnImageUrl } from "@/utils/cdn";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

type CategoryWithLevel = AdminCategory & {
  level: number;
  imageUrl?: string;
};

export default function CategoryList() {
  const t = useTranslations("admin");
  const [categories, setCategories] = useState<CategoryWithLevel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  const buildTree = useCallback(
    (
      items: Array<AdminCategory & { imageUrl?: string }>,
      parentSlug: string | null = null,
      level: number = 0,
    ): CategoryWithLevel[] => {
      const result: CategoryWithLevel[] = [];
      const children = items.filter(
        (item) => (item.parentSlug || null) === parentSlug,
      );

      children.forEach((child) => {
        result.push({ ...child, level });
        result.push(...buildTree(items, child.slug, level + 1));
      });

      return result;
    },
    [],
  );

  const loadCategories = useCallback(async () => {
    try {
      const data = await listAdminTaxonomy("categories");
      const categoriesWithUrls = data.map((category) =>
        category.imageKey
          ? {
              ...category,
              imageUrl: getCdnImageUrl(category.imageKey, "category", {
                width: 80,
                height: 80,
              }),
            }
          : category,
      );
      const tree = buildTree(categoriesWithUrls, null);
      setCategories(tree);
    } catch (error) {
      console.error("Failed to load categories:", error);
    } finally {
      setLoaded(true);
    }
  }, [buildTree]);

  const handleDelete = async (slug: string) => {
    if (deletingSlug) return;

    const hasChildren = categories.some((cat) => cat.parentSlug === slug);
    if (hasChildren) {
      setMessageSeverity("error");
      setMessage(t("categories.hasChildrenAlert"));
      return;
    }

    if (!confirm(t("categories.confirmDelete"))) return;

    flushSync(() => {
      setDeletingSlug(slug);
      setMessage("");
    });

    try {
      await deleteAdminTaxonomy("categories", slug);
      setCategories((prev) =>
        prev.filter((category) => category.slug !== slug),
      );
      setDeletingSlug(null);
      setMessageSeverity("success");
      setMessage(t("categories.deleteSuccess"));
    } catch (error) {
      console.error("Failed to delete category:", error);
      setDeletingSlug(null);
      setMessageSeverity("error");
      setMessage(t("categories.deleteFailed"));
    }
  };

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("categories.listTitle")}
        actions={
          <AdminNavButton href="/categories/add">
            {t("categories.add")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        {loaded && categories.length === 0 && (
          <Typography
            color="text.secondary"
            sx={{ py: 2, textAlign: "center" }}
          >
            {t("categories.empty")}
          </Typography>
        )}
        {categories.map((category) => {
          const nameObj =
            typeof category.name === "string"
              ? JSON.parse(category.name)
              : category.name;
          const indent = category.level * 40;
          const isDeleting = deletingSlug === category.slug;
          return (
            <Box
              key={category.slug}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                p: 1.5,
                ml: `${indent}px`,
                borderLeft: category.level > 0 ? "2px solid #e0e0e0" : "none",
                borderBottom: "1px solid #f0f0f0",
                "&:hover": {
                  backgroundColor: "#f5f5f5",
                },
              }}
            >
              {category.imageUrl ? (
                <Avatar
                  src={category.imageUrl}
                  variant="rounded"
                  sx={{ width: 40, height: 40 }}
                />
              ) : (
                <Avatar variant="rounded" sx={{ width: 40, height: 40 }}>
                  -
                </Avatar>
              )}

              <Box sx={{ flex: 1 }}>
                <Typography
                  variant="body1"
                  sx={{ fontWeight: category.level === 0 ? 600 : 400 }}
                >
                  {nameObj?.[currentLang] || "-"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {category.slug} ·{" "}
                  {t("categories.sortMeta", {
                    sortOrder: category.sortOrder ?? 0,
                  })}
                </Typography>
              </Box>

              <Chip
                label={
                  category.isActive ? t("common.enabled") : t("common.disabled")
                }
                color={category.isActive ? "success" : "default"}
                size="small"
              />

              <Box>
                <AdminNavIconButton
                  href={`/categories/edit/${category.slug}`}
                  size="small"
                  disabled={Boolean(deletingSlug)}
                  aria-label={t("common.edit")}
                >
                  <Edit fontSize="small" />
                </AdminNavIconButton>
                <IconButton
                  size="small"
                  color="error"
                  disabled={Boolean(deletingSlug) && !isDeleting}
                  aria-label={
                    isDeleting ? t("categories.deleting") : t("common.delete")
                  }
                  onClick={() => handleDelete(category.slug)}
                >
                  {isDeleting ? (
                    <CircularProgress size={16} color="error" />
                  ) : (
                    <Delete fontSize="small" />
                  )}
                </IconButton>
              </Box>
            </Box>
          );
        })}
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
