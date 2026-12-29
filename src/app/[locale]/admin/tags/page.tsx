"use client";

import {
  type AdminTag,
  listAdminTaxonomy,
  deleteAdminTaxonomy,
} from "@/lib/admin/gen3Taxonomy";
import { useState, useEffect } from "react";
import { flushSync } from "react-dom";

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
  CircularProgress,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { Delete, Edit } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

export default function TagList() {
  const t = useTranslations("admin");
  const [tags, setTags] = useState<Array<AdminTag>>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  const loadTags = async () => {
    try {
      const data = await listAdminTaxonomy("tags");
      setTags(data);
    } catch (error) {
      console.error("Failed to load tags:", error);
    } finally {
      setLoaded(true);
    }
  };

  const handleDelete = async (slug: string) => {
    if (deletingSlug) return;
    if (!confirm(t("tags.confirmDelete"))) return;

    flushSync(() => {
      setDeletingSlug(slug);
      setMessage("");
    });

    try {
      await deleteAdminTaxonomy("tags", slug);
      setTags((prev) => prev.filter((tag) => tag.slug !== slug));
      setDeletingSlug(null);
      setMessageSeverity("success");
      setMessage(t("tags.deleteSuccess"));
    } catch (error) {
      console.error("Failed to delete tag:", error);
      setDeletingSlug(null);
      setMessageSeverity("error");
      setMessage(t("tags.deleteFailed"));
    }
  };

  useEffect(() => {
    loadTags();
  }, []);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("tags.listTitle")}
        actions={
          <AdminNavButton href="/tags/add">{t("tags.add")}</AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("common.name")}</TableCell>
                <TableCell>{t("common.slug")}</TableCell>
                <TableCell>{t("tags.color")}</TableCell>
                <TableCell>{t("categories.sortOrder")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loaded && tags.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    {t("tags.empty")}
                  </TableCell>
                </TableRow>
              )}
              {tags.map((tag) => {
                const nameObj =
                  typeof tag.name === "string"
                    ? JSON.parse(tag.name)
                    : tag.name;
                const isDeleting = deletingSlug === tag.slug;
                return (
                  <TableRow key={tag.slug}>
                    <TableCell>{nameObj?.[currentLang] || "-"}</TableCell>
                    <TableCell>{tag.slug}</TableCell>
                    <TableCell>
                      <Box
                        sx={{
                          width: 24,
                          height: 24,
                          backgroundColor: tag.color || "#ea580c",
                          borderRadius: 1,
                        }}
                      />
                    </TableCell>
                    <TableCell>{tag.sortOrder || 0}</TableCell>
                    <TableCell>
                      {tag.isActive
                        ? t("common.enabled")
                        : t("common.disabled")}
                    </TableCell>
                    <TableCell>
                      <AdminNavIconButton
                        href={`/tags/edit/${tag.slug}`}
                        disabled={Boolean(deletingSlug)}
                        aria-label={t("common.edit")}
                      >
                        <Edit />
                      </AdminNavIconButton>
                      <IconButton
                        color="error"
                        disabled={Boolean(deletingSlug) && !isDeleting}
                        aria-label={
                          isDeleting ? t("tags.deleting") : t("common.delete")
                        }
                        onClick={() => handleDelete(tag.slug)}
                      >
                        {isDeleting ? (
                          <CircularProgress size={16} color="error" />
                        ) : (
                          <Delete />
                        )}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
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
