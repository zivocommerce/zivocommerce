"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Add, DeleteOutlined, Visibility } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import {
  createAdminGen3Shipment,
  deleteAdminGen3Shipment,
  notifyAdminGen3Shipment,
  type AdminOrderDetail,
} from "@/lib/admin/gen3Orders";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
  type AdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import type { Gen3Shipment } from "@/lib/commerce/gen3OrderStatus";
import AdminFormSection from "@/components/admin/AdminFormSection";

export default function OrderShipmentPanel({
  order,
  onCreated,
}: {
  order: AdminOrderDetail;
  onCreated: () => Promise<void> | void;
}) {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const locale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(locale)
    ? locale
    : DEFAULT_ADMIN_UI_LANG;
  const language = adminUiLangToOrderStatusLang(adminLang);
  const [notify, setNotify] = useState(false);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Gen3Shipment | null>(null);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [selected, setSelected] = useState<Record<string, number>>({});
  const items = useMemo(
    () =>
      [...order.commerce_order_items].sort((a, b) => {
        const aDone = a.quantity - a.shipped_quantity <= 0 ? 1 : 0;
        const bDone = b.quantity - b.shipped_quantity <= 0 ? 1 : 0;
        return aDone - bDone;
      }),
    [order.commerce_order_items],
  );
  const hasShippable = items.some(
    (item) =>
      item.fulfillment_type === "PHYSICAL" &&
      item.shipped_quantity < item.quantity,
  );
  const nameOf = (variantId: string) => {
    const item = order.commerce_order_items.find(
      (line) => line.variant_id === variantId,
    );
    if (!item) return t("orders.unknownProduct");
    return (
      resolveLocalizedText(item.product_name, localeToLang(language)) ||
      item.sku
    );
  };

  async function ship() {
    if (busy) return;
    const quantities = Object.fromEntries(
      Object.entries(selected).filter(([, quantity]) => quantity > 0),
    );
    if (!carrier.trim() || !tracking.trim()) {
      setError(t("orders.fillCarrierAndTracking"));
      return;
    }
    if (!Object.keys(quantities).length) {
      setError(t("orders.selectShipmentItems"));
      return;
    }
    if (
      order.status !== "PAID" &&
      !window.confirm(t("orders.unpaidShipmentConfirm"))
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createAdminGen3Shipment(
        order.id,
        carrier.trim(),
        tracking.trim(),
        quantities,
        notify,
      );
      setSelected({});
      setTracking("");
      setCarrier("");
      setOpen(false);
      alert(t("orders.createShipmentSuccess"));
      await onCreated();
    } catch {
      setError(t("orders.createShipmentFailed"));
    } finally {
      setBusy(false);
    }
  }

  const canShip =
    !order.archived_at && ["PENDING_PAYMENT", "PAID"].includes(order.status);
  const partial = items.some(
    (item) =>
      item.fulfillment_type === "PHYSICAL" &&
      item.shipped_quantity + (selected[item.variant_id] ?? 0) < item.quantity,
  );

  async function sendNotice(shipment: Gen3Shipment) {
    if (busy || deletingId || !canShip) return;
    if (
      !window.confirm(
        t(
          shipment.last_notified_at
            ? "orders.confirmResend"
            : "orders.confirmNotice",
          { tracking: shipment.tracking_number },
        ),
      )
    )
      return;
    setBusy(true);
    try {
      const sent = await notifyAdminGen3Shipment(order.id, shipment);
      alert(t(sent ? "orders.noticeRequested" : "orders.noticeChanged"));
      await onCreated();
    } catch {
      reportAdminError(t("orders.noticeFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function removeShipment(shipment: Gen3Shipment) {
    if (busy || deletingId) return;
    if (!window.confirm(t("orders.confirmDeleteShipment"))) return;
    setDeletingId(shipment.id);
    try {
      await deleteAdminGen3Shipment(order.id, shipment.id);
      if (viewing?.id === shipment.id) setViewing(null);
      alert(t("orders.deleteShipmentSuccess"));
      await onCreated();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      reportAdminError(
        message.includes("SHIPMENT_HAS_RETURN")
          ? t("orders.deleteShipmentHasReturn")
          : t("orders.deleteShipmentFailed"),
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AdminFormSection title={t("orders.shipmentTitle")}>
      <Box className="admin-order-section-toolbar admin-order-section-toolbar-start">
        <Button
          size="small"
          startIcon={<Add />}
          variant="contained"
          disabled={!hasShippable || !canShip || busy || Boolean(deletingId)}
          title={hasShippable ? undefined : t("orders.allItemsAlreadyShipped")}
          onClick={() => {
            setError("");
            setNotify(false);
            setOpen(true);
          }}
        >
          {t("orders.createShipment")}
        </Button>
      </Box>
      {order.commerce_shipments.length > 0 ? (
        <TableContainer className="admin-order-shipment-table">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("orders.shipmentNumber")}</TableCell>
                <TableCell>{t("orders.carrier")}</TableCell>
                <TableCell>{t("orders.trackingNumber")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("orders.shippedAt")}</TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {order.commerce_shipments.map((shipment) => (
                <TableRow key={shipment.id}>
                  <TableCell>{shipment.id.slice(0, 8)}</TableCell>
                  <TableCell>{shipment.carrier}</TableCell>
                  <TableCell>{shipment.tracking_number}</TableCell>
                  <TableCell>
                    <Chip
                      label={t("orders.gen3Fulfillment.SHIPPED")}
                      color="primary"
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {formatAdminDate(shipment.shipped_at, adminLang)}
                    {shipment.last_notified_at && (
                      <Typography sx={{ display: "block" }} variant="caption">
                        {t("orders.lastNotice", {
                          time: formatAdminDate(
                            shipment.last_notified_at,
                            adminLang,
                          ),
                        })}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <Box className="admin-order-shipment-actions">
                      <Button
                        size="small"
                        disabled={!canShip || busy || Boolean(deletingId)}
                        onClick={() => void sendNotice(shipment)}
                      >
                        {t(
                          shipment.last_notified_at
                            ? "orders.resendNotice"
                            : "orders.sendNotice",
                        )}
                      </Button>
                      <IconButton
                        size="small"
                        title={t("orders.shipmentDetail")}
                        onClick={() => setViewing(shipment)}
                      >
                        <Visibility fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        title={t("orders.deleteShipment")}
                        disabled={
                          Boolean(order.archived_at) ||
                          busy ||
                          Boolean(deletingId)
                        }
                        onClick={() => void removeShipment(shipment)}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}

      <Dialog
        open={open}
        onClose={() => !busy && setOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{t("orders.createShipmentDialog")}</DialogTitle>
        <DialogContent>
          {order.status !== "PAID" && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {t("orders.unpaidShipmentHint")}
            </Alert>
          )}
          {error && (
            <AdminErrorDialog message={error} onClose={() => setError("")} />
          )}
          <TextField
            label={t("orders.carrier")}
            fullWidth
            margin="normal"
            value={carrier}
            slotProps={{ htmlInput: { maxLength: 100 } }}
            onChange={(event) => setCarrier(event.target.value)}
          />
          <TextField
            label={t("orders.trackingNumber")}
            fullWidth
            margin="normal"
            value={tracking}
            slotProps={{ htmlInput: { maxLength: 120 } }}
            onChange={(event) => setTracking(event.target.value)}
          />
          <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>
            {t("orders.selectItemsToShip")}
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("common.product")}</TableCell>
                <TableCell>{t("orders.variant")}</TableCell>
                <TableCell>{t("orders.availableQty")}</TableCell>
                <TableCell>{t("orders.shipQty")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items
                .filter((item) => item.fulfillment_type === "PHYSICAL")
                .map((item) => {
                  const available = item.quantity - item.shipped_quantity;
                  const fullyShipped = available <= 0;
                  return (
                    <TableRow
                      key={item.variant_id}
                      sx={fullyShipped ? { opacity: 0.55 } : undefined}
                    >
                      <TableCell>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                            flexWrap: "wrap",
                          }}
                        >
                          {nameOf(item.variant_id)}
                          {fullyShipped ? (
                            <Chip
                              size="small"
                              label={t("orders.itemFullyShipped")}
                            />
                          ) : null}
                        </Box>
                      </TableCell>
                      <TableCell>{item.sku}</TableCell>
                      <TableCell>
                        {fullyShipped
                          ? t("orders.itemFullyShippedQty", {
                              shipped: item.shipped_quantity,
                              total: item.quantity,
                            })
                          : available}
                      </TableCell>
                      <TableCell>
                        <TextField
                          type="number"
                          size="small"
                          disabled={fullyShipped}
                          value={
                            fullyShipped ? 0 : (selected[item.variant_id] ?? 0)
                          }
                          slotProps={{
                            htmlInput: { min: 0, max: available, step: 1 },
                          }}
                          onChange={(event) =>
                            setSelected((previous) => ({
                              ...previous,
                              [item.variant_id]: Math.min(
                                available,
                                Math.max(0, Number(event.target.value) || 0),
                              ),
                            }))
                          }
                          sx={{ width: 100 }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
          {Object.values(selected).some((q) => q > 0) && (
            <Typography sx={{ mt: 2 }}>
              {t("orders.projectedStatus", {
                status: t(
                  partial
                    ? "orders.gen3Fulfillment.PARTIALLY_SHIPPED"
                    : "orders.gen3Fulfillment.SHIPPED",
                ),
              })}
            </Typography>
          )}
          <FormControlLabel
            control={
              <Checkbox
                checked={notify}
                disabled={busy}
                onChange={(e) => setNotify(e.target.checked)}
              />
            }
            label={t("orders.notifyOnCreate")}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => void ship()}
          >
            {busy ? t("orders.creating") : t("orders.createShipment")}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{t("orders.shipmentDetail")}</DialogTitle>
        <DialogContent>
          <Typography>
            <strong>{t("orders.carrierField")}</strong> {viewing?.carrier}
          </Typography>
          <Typography>
            <strong>{t("orders.trackingNumberField")}</strong>{" "}
            {viewing?.tracking_number}
          </Typography>
          <Typography variant="subtitle2" sx={{ mt: 2 }}>
            {t("orders.includedItems")}
          </Typography>
          {viewing?.commerce_shipment_items.map((line) => (
            <Typography key={line.variant_id} variant="body2">
              {nameOf(line.variant_id)} × {line.quantity}
            </Typography>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewing(null)}>{t("common.cancel")}</Button>
        </DialogActions>
      </Dialog>
    </AdminFormSection>
  );
}
