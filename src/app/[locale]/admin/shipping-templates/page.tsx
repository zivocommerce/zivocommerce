"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  FormControlLabel,
  Switch,
  Typography,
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
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";

import {
  deleteGen3ShippingTemplate,
  listGen3ShippingTemplates,
  readGen3ShippingSettings,
  updateGen3ShippingSettings,
  type ShippingTemplate,
} from "@/lib/shipping/gen3Shipping";

export default function ShippingTemplateList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [templates, setTemplates] = useState<ShippingTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [shippingEnabled, setShippingEnabled] = useState(true);
  const [savingEnabled, setSavingEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [templates, settings] = await Promise.all([
        listGen3ShippingTemplates(),
        readGen3ShippingSettings(),
      ]);
      setTemplates(templates);
      setShippingEnabled(settings.shipping_enabled);
    } catch (err) {
      console.error(err);
      setError(t("shipping.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleShipping = async (checked: boolean) => {
    setSavingEnabled(true);
    setMessage("");
    setError("");
    try {
      await updateGen3ShippingSettings({ shipping_enabled: checked });
      setShippingEnabled(checked);
      setMessage(
        checked
          ? t("shipping.enableShippingSuccess")
          : t("shipping.disableShippingSuccess"),
      );
    } catch (err) {
      console.error(err);
      setError(t("shipping.saveShippingEnabledFailed"));
    } finally {
      setSavingEnabled(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t("shipping.confirmDelete"))) return;
    setDeletingId(id);
    setError("");
    try {
      await deleteGen3ShippingTemplate(id);
      void load();
    } catch (err) {
      console.error("Failed to delete:", err);
      setError(t("shipping.deleteFailed"));
    } finally {
      setDeletingId(null);
    }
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
        title={t("shipping.listTitle")}
        actions={
          <AdminNavButton href="/shipping-templates/add" startIcon={<Add />}>
            {t("shipping.addTemplate")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" gutterBottom>
          {t("shipping.featureToggle")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t("shipping.featureToggleHint")}
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={shippingEnabled}
              disabled={savingEnabled}
              onChange={(e) => void handleToggleShipping(e.target.checked)}
            />
          }
          label={shippingEnabled ? t("common.enabled") : t("common.disabled")}
        />
        {!shippingEnabled ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {t("shipping.pickupOnlyWarning")}
          </Alert>
        ) : null}
      </Paper>

      <AdminSuccessDialog
        open={Boolean(message)}
        message={message}
        onConfirm={() => setMessage("")}
      />
      {error ? (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      ) : null}

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>{t("shipping.templateName")}</TableCell>
              <TableCell>{t("common.description")}</TableCell>
              <TableCell>{t("common.type")}</TableCell>
              <TableCell>{t("common.status")}</TableCell>
              <TableCell>{t("common.createdAt")}</TableCell>
              <TableCell>{t("common.actions")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {templates.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  {t("shipping.emptyList")}
                </TableCell>
              </TableRow>
            ) : (
              templates.map((template) => (
                <TableRow key={template.id}>
                  <TableCell>{template.name}</TableCell>
                  <TableCell>{template.description || "-"}</TableCell>
                  <TableCell>{template.type}</TableCell>
                  <TableCell>
                    <Chip
                      label={
                        template.isActive
                          ? t("common.enabled")
                          : t("common.disabled")
                      }
                      color={template.isActive ? "success" : "default"}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {formatAdminDate(template.createdAt, adminLang, {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>
                    <AdminNavIconButton
                      href={`/shipping-templates/edit/${template.id}`}
                      aria-label={t("common.edit")}
                    >
                      <Edit />
                    </AdminNavIconButton>
                    <IconButton
                      onClick={() => void handleDelete(template.id)}
                      color="error"
                      disabled={deletingId != null}
                    >
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
