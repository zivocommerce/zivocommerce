"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Chip,
  FormControlLabel,
  IconButton,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { Add, Edit, Delete } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";

import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

import {
  deleteGen3PickupPoint,
  listGen3PickupPoints,
  type Gen3PickupPoint,
} from "@/lib/pickup/gen3Pickup";
import {
  readGen3ShippingSettings,
  updateGen3ShippingSettings,
} from "@/lib/shipping/gen3Shipping";

export default function PickupPointListPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [points, setPoints] = useState<Gen3PickupPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(false);
  const [shippingEnabled, setShippingEnabled] = useState(true);
  const [savingEnabled, setSavingEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [points, settings] = await Promise.all([
        listGen3PickupPoints(),
        readGen3ShippingSettings(),
      ]);
      setPoints(points);
      setPickupEnabled(settings.pickup_enabled);
      setShippingEnabled(settings.shipping_enabled);
    } catch (err) {
      console.error(err);
      setError(t("pickup.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleEnabled = async (checked: boolean) => {
    setSavingEnabled(true);
    setMessage("");
    setError("");
    try {
      await updateGen3ShippingSettings({ pickup_enabled: checked });
      setPickupEnabled(checked);
      setMessage(
        checked ? t("pickup.enableSuccess") : t("pickup.disableSuccess"),
      );
    } catch (err) {
      console.error(err);
      setError(t("pickup.saveEnabledFailed"));
    } finally {
      setSavingEnabled(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t("pickup.confirmDelete"))) return;
    try {
      await deleteGen3PickupPoint(id);
      void load();
    } catch (err) {
      console.error(err);
      setError(t("pickup.deleteFailed"));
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
        title={t("pickup.listTitle")}
        actions={
          <AdminNavButton href="/pickup-points/add" startIcon={<Add />}>
            {t("pickup.addPoint")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" gutterBottom>
          {t("pickup.featureToggle")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t("pickup.featureToggleHint")}
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={pickupEnabled}
              disabled={savingEnabled}
              onChange={(e) => void handleToggleEnabled(e.target.checked)}
            />
          }
          label={pickupEnabled ? t("common.enabled") : t("common.disabled")}
        />
        {!shippingEnabled && pickupEnabled ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            {t("pickup.pickupOnlyActiveHint")}
          </Alert>
        ) : null}
        {!shippingEnabled && !pickupEnabled ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {t("pickup.noDeliveryWarning")}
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
              <TableCell>{t("pickup.fieldName")}</TableCell>
              <TableCell>{t("pickup.fieldCity")}</TableCell>
              <TableCell>{t("pickup.fieldCountry")}</TableCell>
              <TableCell>{t("pickup.fieldSortOrder")}</TableCell>
              <TableCell>{t("common.status")}</TableCell>
              <TableCell>{t("common.createdAt")}</TableCell>
              <TableCell>{t("common.actions")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {points.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  {t("pickup.emptyList")}
                </TableCell>
              </TableRow>
            ) : (
              points.map((point) => (
                <TableRow key={point.id}>
                  <TableCell>{point.name}</TableCell>
                  <TableCell>{point.city || "-"}</TableCell>
                  <TableCell>{point.country}</TableCell>
                  <TableCell>{point.sortOrder ?? 0}</TableCell>
                  <TableCell>
                    <Chip
                      label={
                        point.isActive
                          ? t("common.enabled")
                          : t("common.disabled")
                      }
                      color={point.isActive ? "success" : "default"}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {formatAdminDate(point.createdAt, adminLang, {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>
                    <AdminNavIconButton
                      href={`/pickup-points/edit/${point.id}`}
                      aria-label={t("common.edit")}
                    >
                      <Edit />
                    </AdminNavIconButton>
                    <IconButton
                      onClick={() => void handleDelete(point.id)}
                      color="error"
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
