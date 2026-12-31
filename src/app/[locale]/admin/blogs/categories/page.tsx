"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

import { deleteAdminImages } from "@/lib/media/adminImageClient";
import {
  type AdminBlogCategory,
  listAdminBlogCategories,
  deleteAdminBlogCategory,
} from "@/lib/admin/gen3Blog";
import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";

import {
  Paper,
  IconButton,
  Chip,
  Box,
  Avatar,
  Typography,
} from "@mui/material";
import { Delete, Edit } from "@mui/icons-material";
import { getCdnImageUrl } from "@/utils/cdn";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

type CategoryWithLevel = AdminBlogCategory & {
  level: number;
  imageUrl?: string;
};

export default function BlogCategoryList() {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const [categories, setCategories] = useState<CategoryWithLevel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentLang, setCurrentLang] = useAdminListLanguage();

  const buildTree = useCallback(
    (
      items: Array<AdminBlogCategory & { imageUrl?: string }>,
      parentId: string | null = null,
      level: number = 0,
    ): CategoryWithLevel[] => {
      const result: CategoryWithLevel[] = [];
      const children = items.filter(
        (item) => (item.parentId || null) === parentId,
      );

      children.forEach((child) => {
        result.push({ ...child, level });
        result.push(...buildTree(items, child.id, level + 1));
      });

      return result;
    },
    [],
  );

  const loadCategories = useCallback(async () => {
    try {
      const data = await listAdminBlogCategories();
      // Use CDN URLs (same as storefront). Amplify getUrl signed links are
      // flaky under parallel list loads and expire — causing Avatar fallbacks.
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
      console.error("Failed to load blog categories:", error);
    } finally {
      setLoaded(true);
    }
  }, [buildTree]);

  const handleDelete = async (id: string) => {
    const hasChildren = categories.some((cat) => cat.parentId === id);
    if (hasChildren) {
      reportAdminError(t("blogs.deleteCategoryHasChildren"));
      return;
    }

    if (!confirm(t("blogs.confirmDeleteCategory"))) return;

    try {
      const target = categories.find((cat) => cat.id === id);
      await deleteAdminBlogCategory(id);
      if (target?.imageKey) {
        await deleteAdminImages([target.imageKey]);
      }
      loadCategories();
    } catch (error) {
      console.error("Failed to delete category:", error);
    }
  };

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("blogs.categories")}
        actions={
          <AdminNavButton href="/blogs/categories/add">
            {t("blogs.addCategoryBtn")}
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
            {t("blogs.emptyCategories")}
          </Typography>
        )}
        {categories.map((category) => {
          const nameObj =
            typeof category.name === "string"
              ? JSON.parse(category.name)
              : category.name;
          const indent = category.level * 40;
          return (
            <Box
              key={category.id}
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
                  {category.fullPath} ·{" "}
                  {t("blogs.sortOrderLabel", {
                    order: category.sortOrder ?? 0,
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
                  href={`/blogs/categories/edit/${category.id}`}
                  size="small"
                  aria-label={t("common.edit")}
                >
                  <Edit fontSize="small" />
                </AdminNavIconButton>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => handleDelete(category.id)}
                >
                  <Delete fontSize="small" />
                </IconButton>
              </Box>
            </Box>
          );
        })}
      </Paper>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
