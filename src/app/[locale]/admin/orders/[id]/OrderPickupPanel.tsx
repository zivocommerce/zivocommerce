"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import { Add } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import AdminFormSection from "@/components/admin/AdminFormSection";
import {
  recordAdminGen3Pickup,
  type AdminOrderDetail,
} from "@/lib/admin/gen3Orders";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

export default function OrderPickupPanel({
  order,
  onRecorded,
}: {
  order: AdminOrderDetail;
  onRecorded: () => Promise<void> | void;
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const adminLang = isAdminUiLang(locale) ? locale : DEFAULT_ADMIN_UI_LANG;
  const language = adminUiLangToOrderStatusLang(adminLang);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Record<string, number>>({});
  const items = useMemo(
    () =>
      [...order.commerce_order_items]
        .filter((item) => item.fulfillment_type === "PHYSICAL")
        .sort((a, b) => {
          const aDone = a.quantity - a.shipped_quantity <= 0 ? 1 : 0;
          const bDone = b.quantity - b.shipped_quantity <= 0 ? 1 : 0;
          return aDone - bDone;
        }),
    [order.commerce_order_items],
  );
  const orderClosed =
    order.status === "CANCELLED" || order.status === "EXPIRED";
  const hasCollectable =
    !orderClosed && items.some((item) => item.shipped_quantity < item.quantity);
  const nameOf = (item: (typeof items)[number]) =>
    resolveLocalizedText(item.product_name, localeToLang(language)) || item.sku;

  async function collect() {
    if (busy) return;
    const quantities = Object.fromEntries(
      Object.entries(selected).filter(([, quantity]) => quantity > 0),
    );
    if (!Object.keys(quantities).length) {
      setError(t("orders.selectPickupItems"));
      return;
    }
    if (
      order.status !== "PAID" &&
      !window.confirm(t("orders.unpaidPickupConfirm"))
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await recordAdminGen3Pickup(order.id, quantities);
      setSelected({});
      setOpen(false);
      alert(t("orders.recordPickupSuccess"));
      await onRecorded();
    } catch {
      setError(t("orders.recordPickupFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminFormSection title={t("orders.pickupRecordTitle")}>
      <Box className="admin-order-section-toolbar">
        <Button
          size="small"
          startIcon={<Add />}
          variant="contained"
          disabled={
            !hasCollectable || Boolean(order.archived_at) || orderClosed
          }
          title={
            orderClosed
              ? t("orders.closedOrderPickupBlocked")
              : hasCollectable
                ? undefined
                : t("orders.allItemsAlreadyCollected")
          }
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          {t("orders.recordPickup")}
        </Button>
      </Box>
      <Table size="small" className="admin-order-full-table">
        <TableHead>
          <TableRow>
            <TableCell>{t("common.product")}</TableCell>
            <TableCell>{t("orders.variant")}</TableCell>
            <TableCell>{t("orders.pickedQty")}</TableCell>
            <TableCell>{t("orders.remainingPickupQty")}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.variant_id}>
              <TableCell>{nameOf(item)}</TableCell>
              <TableCell>{item.sku}</TableCell>
              <TableCell>
                <Chip
                  size="small"
                  label={`${item.shipped_quantity}/${item.quantity}`}
                  color={
                    item.shipped_quantity === item.quantity
                      ? "success"
                      : "default"
                  }
                />
              </TableCell>
              <TableCell>{item.quantity - item.shipped_quantity}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog
        open={open}
        onClose={() => !busy && setOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{t("orders.recordPickup")}</DialogTitle>
        <DialogContent>
          {order.status !== "PAID" && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {t("orders.unpaidPickupHint")}
            </Alert>
          )}
          {error && (
            <AdminErrorDialog message={error} onClose={() => setError("")} />
          )}
          <Table size="small" sx={{ mt: 1 }}>
            <TableHead>
              <TableRow>
                <TableCell>{t("common.product")}</TableCell>
                <TableCell>{t("orders.variant")}</TableCell>
                <TableCell>{t("orders.availablePickupQty")}</TableCell>
                <TableCell>{t("orders.collectQty")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => {
                const available = item.quantity - item.shipped_quantity;
                const fullyCollected = available <= 0;
                return (
                  <TableRow
                    key={item.variant_id}
                    sx={fullyCollected ? { opacity: 0.55 } : undefined}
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
                        {nameOf(item)}
                        {fullyCollected ? (
                          <Chip
                            size="small"
                            label={t("orders.itemFullyCollected")}
                          />
                        ) : null}
                      </Box>
                    </TableCell>
                    <TableCell>{item.sku}</TableCell>
                    <TableCell>
                      {fullyCollected
                        ? t("orders.itemFullyCollectedQty", {
                            collected: item.shipped_quantity,
                            total: item.quantity,
                          })
                        : available}
                    </TableCell>
                    <TableCell>
                      <TextField
                        type="number"
                        size="small"
                        disabled={fullyCollected}
                        value={
                          fullyCollected ? 0 : (selected[item.variant_id] ?? 0)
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
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => void collect()}
          >
            {busy ? t("orders.recordingPickup") : t("orders.recordPickup")}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminFormSection>
  );
}
