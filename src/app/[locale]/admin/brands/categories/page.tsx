"use client";

import {
  type AdminBrandGroup,
  listAdminTaxonomy,
  deleteAdminTaxonomy,
} from "@/lib/admin/gen3Taxonomy";
import { useState, useEffect } from "react";
import { flushSync } from "react-dom";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Box,
  IconButton,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { Add, Edit, Delete } from "@mui/icons-material";

import { useTranslations, useLocale } from "next-intl";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

type BrandCategory = AdminBrandGroup;

export default function BrandCategoryList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [categories, setCategories] = useState<BrandCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const data = await listAdminTaxonomy("brandGroups");
      setCategories(data);
    } catch (error) {
      console.error("Failed to load brand categories:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    if (!confirm(t("brands.confirmDeleteCategory"))) return;

    flushSync(() => {
      setDeletingId(id);
      setMessage("");
    });

    try {
      await deleteAdminTaxonomy("brandGroups", id);
      setCategories((prev) => prev.filter((category) => category.id !== id));
      setDeletingId(null);
      setMessageSeverity("success");
      setMessage(t("brands.deleteCategorySuccess"));
    } catch (error) {
      console.error("Failed to delete brand category:", error);
      setDeletingId(null);
      setMessageSeverity("error");
      setMessage(t("brands.deleteCategoryFailed"));
    }
  };

  const getName = (
    nameJson: string | Record<string, string>,
    lang: string = "zh",
  ) => {
    if (typeof nameJson === "string") {
      try {
        const parsed = JSON.parse(nameJson);
        return parsed[lang] || "-";
      } catch {
        return nameJson;
      }
    }
    return nameJson?.[lang] || "-";
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("brands.categoryManagement")}
        actions={
          <AdminNavButton href="/brands/categories/add" startIcon={<Add />}>
            {t("brands.addCategory")}
          </AdminNavButton>
        }
      />

      <Paper>
        <Box className="admin-lang-filter" sx={{ px: 2, pt: 2, pb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("common.name")}</TableCell>
                <TableCell sx={{ width: 140, maxWidth: 140 }}>
                  {t("common.description")}
                </TableCell>
                <TableCell>{t("categories.sortOrder")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.createdAt")}</TableCell>
                <TableCell sx={{ width: 88, whiteSpace: "nowrap" }}>
                  {t("common.actions")}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    {t("brands.emptyCategories")}
                  </TableCell>
                </TableRow>
              ) : (
                categories.map((category) => {
                  const isDeleting = deletingId === category.id;
                  const description = category.description
                    ? getName(
                        category.description as string | Record<string, string>,
                        currentLang,
                      )
                    : "-";
                  return (
                    <TableRow key={category.id}>
                      <TableCell>
                        {getName(
                          category.name as string | Record<string, string>,
                          currentLang,
                        )}
                      </TableCell>
                      <TableCell
                        sx={{
                          width: 140,
                          maxWidth: 140,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={description === "-" ? undefined : description}
                      >
                        {description}
                      </TableCell>
                      <TableCell>{category.sortOrder}</TableCell>
                      <TableCell>
                        <Chip
                          label={
                            category.isActive
                              ? t("common.enabled")
                              : t("common.disabled")
                          }
                          color={category.isActive ? "success" : "default"}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        {formatAdminDate(category.createdAt, adminLang, {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                        })}
                      </TableCell>
                      <TableCell sx={{ width: 88, whiteSpace: "nowrap" }}>
                        <AdminNavIconButton
                          href={`/brands/categories/edit/${category.id}`}
                          size="small"
                          disabled={Boolean(deletingId)}
                          aria-label={t("common.edit")}
                        >
                          <Edit fontSize="small" />
                        </AdminNavIconButton>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={Boolean(deletingId) && !isDeleting}
                          aria-label={
                            isDeleting
                              ? t("brands.deletingCategory")
                              : t("common.delete")
                          }
                          onClick={() => handleDelete(category.id)}
                        >
                          {isDeleting ? (
                            <CircularProgress size={16} color="error" />
                          ) : (
                            <Delete fontSize="small" />
                          )}
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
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
