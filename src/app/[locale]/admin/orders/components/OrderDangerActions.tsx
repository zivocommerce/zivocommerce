"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

import { useEffect, useState, type ReactNode } from "react";
import { Typography, Button, TextField, MenuItem } from "@mui/material";
import AdminFormSection from "@/components/admin/AdminFormSection";
import { Archive, Unarchive, DeleteForever } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/config/orderStatus";
import {
  type AdminUiLang,
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import {
  deleteAdminGen3Order,
  setAdminGen3OrderArchived,
  updateAdminGen3OrderStatus,
  type AdminOrderDetail,
} from "@/lib/admin/gen3Orders";
import {
  GEN3_PAYMENT_STATUSES,
  type Gen3PaymentStatus,
} from "@/lib/commerce/gen3OrderStatus";

function paymentLabel(
  status: Gen3PaymentStatus,
  language: ReturnType<typeof adminUiLangToOrderStatusLang>,
  expiredLabel: string,
) {
  if (status === "PAID") return getPaymentStatusLabel("PAID", language);
  if (status === "EXPIRED") return expiredLabel;
  return getOrderStatusLabel(status, language);
}

export default function OrderDangerActions({
  order,
  fulfillment,
  fulfillmentOptions,
  onFulfillmentChange,
  onFulfillmentUpdate,
  priceEdit,
  onUpdated,
  onHardDeleted,
}: {
  order: AdminOrderDetail;
  fulfillment: string;
  fulfillmentOptions: Array<{ value: string; label: string }>;
  onFulfillmentChange: (status: string) => void;
  onFulfillmentUpdate: () => void;
  priceEdit?: ReactNode;
  onUpdated: () => void;
  onHardDeleted: () => void;
}) {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const orderStatusLang = adminUiLangToOrderStatusLang(adminLang);
  const isArchived = Boolean(order.archived_at);
  const [paymentStatus, setPaymentStatus] = useState(order.status);
  const paymentLocked =
    isArchived || order.status === "CANCELLED" || order.status === "EXPIRED";
  const orderNumber = order.order_number;

  useEffect(() => {
    setPaymentStatus(order.status);
  }, [order.status]);

  const labelFor = (status: Gen3PaymentStatus) =>
    paymentLabel(status, orderStatusLang, t("orders.gen3Expired"));

  const handleUpdatePaymentStatus = async () => {
    if (paymentLocked || paymentStatus === order.status) return;
    if (
      !window.confirm(
        t("orders.confirmPaymentStatusChange", {
          orderNumber,
          from: labelFor(order.status),
          to: labelFor(paymentStatus),
        }),
      )
    ) {
      return;
    }
    try {
      await updateAdminGen3OrderStatus(
        order.id,
        paymentStatus,
        order.fulfillment_status,
      );
      alert(t("orders.paymentStatusUpdated"));
      onUpdated();
    } catch (error) {
      console.error(error);
      reportAdminError(t("orders.updateFailed"));
    }
  };

  const handleArchiveToggle = async () => {
    const message = isArchived
      ? t("orders.confirmRestore", { orderNumber })
      : t("orders.confirmArchive", { orderNumber });
    if (!window.confirm(message)) return;
    try {
      await setAdminGen3OrderArchived(order.id, !isArchived);
      alert(isArchived ? t("orders.restored") : t("orders.archived"));
      onUpdated();
    } catch (error) {
      console.error(error);
      reportAdminError(t("common.operationFailed"));
    }
  };

  const handleHardDelete = async () => {
    if (!isArchived) return;
    const suffix = orderNumber.slice(-4);
    const input = window.prompt(
      t("orders.confirmHardDelete", { orderNumber, suffix }),
    );
    if (input !== suffix) {
      if (input != null) reportAdminError(t("orders.confirmCodeMismatch"));
      return;
    }
    try {
      await deleteAdminGen3Order(order.id);
      alert(t("orders.hardDeleted"));
      onHardDeleted();
    } catch (error) {
      console.error(error);
      reportAdminError(t("common.deleteFailed"));
    }
  };

  return (
    <AdminFormSection title={t("orders.operationsTitle")}>
      <div className="admin-order-ops">
        <div className="admin-order-ops-fields">
          <div className="admin-order-ops-field">
            <span className="admin-order-ops-label">
              {t("orders.statusLabel")}
            </span>
            <TextField
              select
              size="small"
              value={fulfillment}
              onChange={(event) => onFulfillmentChange(event.target.value)}
            >
              {fulfillmentOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="contained"
              disabled={fulfillment === order.fulfillment_status}
              onClick={onFulfillmentUpdate}
            >
              {t("orders.updateStatusButton")}
            </Button>
          </div>
          <div className="admin-order-ops-field">
            <span className="admin-order-ops-label">
              {t("orders.paymentStatusLabel")}
            </span>
            <TextField
              select
              size="small"
              value={paymentStatus}
              onChange={(event) =>
                setPaymentStatus(event.target.value as Gen3PaymentStatus)
              }
              disabled={paymentLocked}
            >
              {GEN3_PAYMENT_STATUSES.map((status) => (
                <MenuItem key={status} value={status}>
                  {labelFor(status)}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="outlined"
              disabled={paymentLocked || paymentStatus === order.status}
              onClick={() => void handleUpdatePaymentStatus()}
            >
              {t("orders.updatePaymentStatusButton")}
            </Button>
            {priceEdit ? (
              <div className="admin-order-ops-extra">{priceEdit}</div>
            ) : null}
            <Typography
              className="admin-order-ops-hint"
              variant="caption"
              color="text.secondary"
            >
              {paymentLocked
                ? isArchived
                  ? t("orders.paymentStatusArchivedLocked")
                  : t("orders.paymentStatusLocked")
                : t("orders.confirmPaymentStatusHint")}
            </Typography>
          </div>
        </div>
        <div className="admin-order-ops-danger">
          <div className="admin-order-ops-danger-actions">
            <Button
              variant="outlined"
              color={isArchived ? "primary" : "warning"}
              startIcon={isArchived ? <Unarchive /> : <Archive />}
              onClick={() => void handleArchiveToggle()}
            >
              {isArchived ? t("orders.restoreOrder") : t("orders.archiveOrder")}
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteForever />}
              disabled={!isArchived}
              onClick={() => void handleHardDelete()}
            >
              {t("orders.hardDelete")}
            </Button>
          </div>
          {!isArchived && (
            <Typography variant="caption" color="text.secondary">
              {t("orders.archiveBeforeDelete")}
            </Typography>
          )}
        </div>
      </div>
    </AdminFormSection>
  );
}
