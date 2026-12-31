"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import {
  repriceAdminGen3Order,
  type AdminOrderDetail,
} from "@/lib/admin/gen3Orders";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function amountChanged(current: number, nextRaw: string): boolean {
  const next = Number(nextRaw);
  if (!Number.isFinite(next)) return true;
  return money(next) !== money(current);
}

export default function OrderPriceEdit({
  order,
  onSaved,
}: {
  order: AdminOrderDetail;
  onSaved: () => void;
}) {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const locale = useLocale();
  const language = adminUiLangToOrderStatusLang(
    isAdminUiLang(locale) ? locale : DEFAULT_ADMIN_UI_LANG,
  );
  const shippingLocked = order.delivery_method !== "SHIPPING";
  const items = order.commerce_order_items;
  const [lines, setLines] = useState(() =>
    items.map((item) => ({
      unitPrice: money(Number(item.unit_price)),
      reason: "",
    })),
  );
  const [shippingFee, setShippingFee] = useState(
    money(Number(order.shipping_fee)),
  );
  const [shippingReason, setShippingReason] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const discount =
    Number(order.threshold_discount) + Number(order.coupon_discount);
  const preview = useMemo(() => {
    const subtotal = lines.reduce((sum, line, index) => {
      const quantity = Number(items[index]?.quantity ?? 0);
      const unit = Number(line.unitPrice);
      if (!Number.isFinite(unit)) return sum;
      return sum + Math.round(unit * quantity * 100) / 100;
    }, 0);
    const shipping = shippingLocked
      ? Number(order.shipping_fee)
      : Number(shippingFee);
    return {
      subtotal,
      total:
        Math.round(
          (subtotal - discount + (Number.isFinite(shipping) ? shipping : 0)) *
            100,
        ) / 100,
      belowDiscount: subtotal < discount,
      invalid:
        lines.some(
          (line) =>
            !Number.isFinite(Number(line.unitPrice)) ||
            Number(line.unitPrice) < 0,
        ) ||
        (!shippingLocked &&
          (!Number.isFinite(Number(shippingFee)) || Number(shippingFee) < 0)),
    };
  }, [discount, items, lines, order.shipping_fee, shippingFee, shippingLocked]);

  const shippingChanged =
    !shippingLocked && amountChanged(Number(order.shipping_fee), shippingFee);
  const missingReason =
    lines.some(
      (line, index) =>
        amountChanged(Number(items[index]?.unit_price ?? 0), line.unitPrice) &&
        !line.reason.trim(),
    ) ||
    (shippingChanged && !shippingReason.trim());

  const errorMessage = (raw: string) => {
    const code = [
      "REASON_REQUIRED",
      "SUBTOTAL_BELOW_DISCOUNT",
      "PAYMENT_IN_REVIEW",
      "NOT_UNPAID",
      "NO_CHANGES",
      "ORDER_CHANGED",
      "SHIPPING_NOT_EDITABLE",
      "TOTAL_NOT_POSITIVE",
      "INVALID_AMOUNT",
    ].find((item) => raw.includes(item));
    return t(
      `orders.priceEditError.${code === "INVALID_AMOUNT" ? "FAILED" : (code ?? "FAILED")}`,
    );
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload: Record<string, { unitPrice: number; reason: string }> = {};
      lines.forEach((line, index) => {
        const item = items[index];
        if (!item) return;
        payload[item.variant_id] = {
          unitPrice: Number(line.unitPrice),
          reason: line.reason.trim(),
        };
      });
      await repriceAdminGen3Order(
        order.id,
        payload,
        shippingLocked ? Number(order.shipping_fee) : Number(shippingFee),
        shippingReason.trim(),
      );
      setOpen(false);
      onSaved();
    } catch (error) {
      reportAdminError(
        errorMessage(error instanceof Error ? error.message : "FAILED"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        {t("orders.priceEditButton")}
      </Button>
      <Dialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t("orders.priceEditTitle")}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("orders.priceEditHint")}
          </Typography>
          <Box sx={{ display: "grid", gap: 2 }}>
            {items.map((item, index) => {
              const line = lines[index];
              if (!line) return null;
              const changed = amountChanged(
                Number(item.unit_price),
                line.unitPrice,
              );
              return (
                <Box key={item.variant_id} sx={{ display: "grid", gap: 1 }}>
                  <Typography variant="body2">
                    {resolveLocalizedText(
                      item.product_name,
                      localeToLang(language),
                    )}{" "}
                    · {item.sku} × {item.quantity}
                  </Typography>
                  <TextField
                    label={t("orders.newUnitPrice")}
                    type="number"
                    size="small"
                    value={line.unitPrice}
                    slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                    onChange={(event) => {
                      const value = event.target.value;
                      setLines((current) =>
                        current.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, unitPrice: value }
                            : row,
                        ),
                      );
                    }}
                  />
                  {changed ? (
                    <TextField
                      label={t("orders.adjustReason")}
                      size="small"
                      required
                      value={line.reason}
                      onChange={(event) => {
                        const value = event.target.value;
                        setLines((current) =>
                          current.map((row, rowIndex) =>
                            rowIndex === index
                              ? { ...row, reason: value }
                              : row,
                          ),
                        );
                      }}
                    />
                  ) : null}
                </Box>
              );
            })}
            {shippingLocked ? null : (
              <Box sx={{ display: "grid", gap: 1 }}>
                <TextField
                  label={t("orders.shippingNewFee")}
                  type="number"
                  size="small"
                  value={shippingFee}
                  slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                  onChange={(event) => setShippingFee(event.target.value)}
                />
                {shippingChanged ? (
                  <TextField
                    label={t("orders.shippingReason")}
                    size="small"
                    required
                    value={shippingReason}
                    onChange={(event) => setShippingReason(event.target.value)}
                  />
                ) : null}
              </Box>
            )}
            <Typography variant="body2">
              {preview.belowDiscount
                ? t("orders.priceEditError.SUBTOTAL_BELOW_DISCOUNT")
                : t("orders.priceEditPreview", {
                    total: `${order.currency} ${money(preview.total)}`,
                    tax: `${order.currency} ${money(0)}`,
                  })}
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="contained"
            disabled={
              saving ||
              preview.belowDiscount ||
              preview.invalid ||
              missingReason
            }
            onClick={() => void save()}
          >
            {t("orders.savePriceEdit")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
