"use client";

import {
  type AdminBrand,
  listAdminTaxonomy,
  deleteAdminTaxonomy,
} from "@/lib/admin/gen3Taxonomy";
import { getCdnImageUrl } from "@/utils/cdn";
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
  Avatar,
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

type BrandWithUrl = AdminBrand & { logoUrl?: string };

export default function BrandList() {
  const t = useTranslations("admin");
  const [brands, setBrands] = useState<BrandWithUrl[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  const loadBrands = async () => {
    try {
      const data = await listAdminTaxonomy("brands");
      const brandsWithUrls = data.map((brand) => ({
        ...brand,
        logoUrl: brand.logo
          ? getCdnImageUrl(brand.logo, brand.slug)
          : undefined,
      }));
      setBrands(brandsWithUrls);
    } catch (error) {
      console.error("Failed to load brands:", error);
    } finally {
      setLoaded(true);
    }
  };

  const handleDelete = async (slug: string) => {
    if (deletingSlug) return;
    if (!confirm(t("brands.confirmDelete"))) return;

    flushSync(() => {
      setDeletingSlug(slug);
      setMessage("");
    });

    try {
      await deleteAdminTaxonomy("brands", slug);
      setBrands((prev) => prev.filter((brand) => brand.slug !== slug));
      setDeletingSlug(null);
      setMessageSeverity("success");
      setMessage(t("brands.deleteSuccess"));
    } catch (error) {
      console.error("Failed to delete brand:", error);
      setDeletingSlug(null);
      setMessageSeverity("error");
      setMessage(t("brands.deleteFailed"));
    }
  };

  useEffect(() => {
    loadBrands();
  }, []);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("brands.listTitle")}
        actions={
          <AdminNavButton href="/brands/add">{t("brands.add")}</AdminNavButton>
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
                <TableCell>Logo</TableCell>
                <TableCell>{t("common.name")}</TableCell>
                <TableCell>{t("common.slug")}</TableCell>
                <TableCell>{t("brands.website")}</TableCell>
                <TableCell>{t("categories.sortOrder")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loaded && brands.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    {t("brands.empty")}
                  </TableCell>
                </TableRow>
              )}
              {brands.map((brand) => {
                const nameObj =
                  typeof brand.name === "string"
                    ? JSON.parse(brand.name)
                    : brand.name;
                const isDeleting = deletingSlug === brand.slug;

                return (
                  <TableRow key={brand.slug}>
                    <TableCell>
                      {brand.logoUrl ? (
                        <Avatar src={brand.logoUrl} variant="rounded" />
                      ) : (
                        <Avatar variant="rounded">-</Avatar>
                      )}
                    </TableCell>
                    <TableCell>{nameObj?.[currentLang] || "-"}</TableCell>
                    <TableCell>{brand.slug}</TableCell>
                    <TableCell>
                      {brand.website ? (
                        <a
                          href={brand.website}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {brand.website
                            .replace(/^https?:\/\//, "")
                            .substring(0, 20)}
                        </a>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>{brand.sortOrder || 0}</TableCell>
                    <TableCell>
                      {brand.isActive
                        ? t("common.enabled")
                        : t("common.disabled")}
                    </TableCell>
                    <TableCell>
                      <AdminNavIconButton
                        href={`/brands/edit/${brand.slug}`}
                        disabled={Boolean(deletingSlug)}
                        aria-label={t("common.edit")}
                      >
                        <Edit />
                      </AdminNavIconButton>
                      <IconButton
                        color="error"
                        disabled={Boolean(deletingSlug) && !isDeleting}
                        aria-label={
                          isDeleting ? t("brands.deleting") : t("common.delete")
                        }
                        onClick={() => handleDelete(brand.slug)}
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
