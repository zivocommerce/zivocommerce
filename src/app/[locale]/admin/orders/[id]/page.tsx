"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import OrderEmails from "./OrderEmails";
import OrderPayments from "./OrderPayments";
import OrderPriceEdit from "./OrderPriceEdit";
import OrderPickupPanel from "./OrderPickupPanel";
import OrderShipmentPanel from "./OrderShipmentPanel";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Box,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminFormSection from "@/components/admin/AdminFormSection";
import OrderDangerActions from "../components/OrderDangerActions";
import ShippingAddress from "../components/ShippingAddress";
import { adminHref } from "@/lib/admin/adminPaths";
import {
  getAdminGen3Order,
  updateAdminGen3OrderStatus,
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
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/config/orderStatus";
import {
  GEN3_FULFILLMENT_LABELS,
  type Gen3FulfillmentStatus,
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

function statusColor(
  status: string,
): "default" | "primary" | "success" | "error" | "warning" {
  switch (status) {
    case "PENDING_PAYMENT":
    case "PARTIALLY_SHIPPED":
    case "READY_FOR_PICKUP":
      return "warning";
    case "FULFILLED":
      return "success";
    case "SHIPPED":
      return "primary";
    case "CANCELLED":
    case "EXPIRED":
      return "error";
    default:
      return "default";
  }
}

function tableLabel(label: string) {
  return label.replace(/[:：]\s*$/, "");
}

function addressCard(order: AdminOrderDetail) {
  const shipping = order.shipping_address;
  const contact = order.pickup_contact;
  if (order.delivery_method === "PICKUP") {
    return {
      firstName: contact?.firstName,
      lastName: contact?.lastName,
      phone: contact?.phone,
      email: order.guest_email ?? undefined,
    };
  }
  return {
    firstName: shipping?.firstName,
    lastName: shipping?.lastName,
    phone: shipping?.phoneNumber || shipping?.phone,
    address: [
      shipping?.addressLine1,
      shipping?.addressLine2,
      shipping?.district,
    ]
      .filter(Boolean)
      .join(", "),
    city: shipping?.city,
    state: shipping?.province || shipping?.state,
    zipCode: shipping?.postalCode || shipping?.zipCode,
    country: shipping?.country,
    email: shipping?.email || order.guest_email || undefined,
  };
}

export default function OrderDetail() {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const locale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(locale)
    ? locale
    : DEFAULT_ADMIN_UI_LANG;
  const language = adminUiLangToOrderStatusLang(adminLang);
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fulfillment, setFulfillment] =
    useState<Gen3FulfillmentStatus>("UNFULFILLED");

  async function loadOrder() {
    const data = await getAdminGen3Order(id);
    setOrder(data);
    if (data) setFulfillment(data.fulfillment_status);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setOrder(null);
    void getAdminGen3Order(id)
      .then((data) => {
        if (!active) return;
        setOrder(data);
        if (data) setFulfillment(data.fulfillment_status);
      })
      .catch(() => {
        if (active) setError(t("common.loadFailed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, t]);

  async function saveFulfillment() {
    if (!order || fulfillment === order.fulfillment_status) return;
    try {
      await updateAdminGen3OrderStatus(order.id, order.status, fulfillment);
      alert(t("orders.statusUpdated"));
      await loadOrder();
    } catch {
      reportAdminError(t("orders.updateFailed"));
    }
  }

  if (loading) {
    return (
      <AdminPage maxWidth="md">
        <AdminLoading />
      </AdminPage>
    );
  }

  if (!order) {
    return (
      <AdminPage maxWidth="md">
        {error ? (
          <AdminErrorDialog message={error} />
        ) : (
          <Typography>{t("common.noData")}</Typography>
        )}
      </AdminPage>
    );
  }

  const merchandise = order.commerce_order_items.reduce(
    (sum, item) => sum + Number(item.subtotal),
    0,
  );
  const money = (amount: number) =>
    `${order.currency} ${Number(amount).toFixed(2)}`;
  const fulfillmentOptions = (
    Object.keys(GEN3_FULFILLMENT_LABELS) as Gen3FulfillmentStatus[]
  ).map((status) => ({
    value: status,
    label: t(`orders.gen3Fulfillment.${status}`),
  }));

  return (
    <AdminPage maxWidth="md" className="admin-order-detail">
      <AdminPageHeader
        title={
          <>
            {t("orders.detailTitle")}
            {order.archived_at && (
              <Typography
                component="span"
                variant="body2"
                color="text.secondary"
                sx={{ ml: 2, fontWeight: 400 }}
              >
                {t("orders.archivedSuffix")}
              </Typography>
            )}
          </>
        }
        subtitle={order.order_number}
        actions={
          <AdminNavButton href="/orders" variant="outlined">
            {t("orders.backToList")}
          </AdminNavButton>
        }
      />
      <div className="admin-form">
        <AdminFormSection title={t("orders.orderInfo")}>
          <TableContainer>
            <Table size="small" className="admin-order-meta-table">
              <TableHead>
                <TableRow>
                  <TableCell>
                    {tableLabel(t("orders.orderNumberLabel"))}
                  </TableCell>
                  <TableCell>
                    {tableLabel(t("orders.buyerTypeLabel"))}
                  </TableCell>
                  <TableCell>
                    {tableLabel(t("orders.createdAtLabel"))}
                  </TableCell>
                  <TableCell>{tableLabel(t("orders.statusLabel"))}</TableCell>
                  <TableCell>
                    {tableLabel(t("orders.paymentStatusLabel"))}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <TableRow>
                  <TableCell>{order.order_number}</TableCell>
                  <TableCell>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        flexWrap: "wrap",
                      }}
                    >
                      <Chip
                        label={
                          order.owner_id
                            ? t("orders.memberOrderValue")
                            : t("orders.guestOrderValue")
                        }
                        size="small"
                        color={order.owner_id ? "success" : "info"}
                      />
                      {order.guest_email ? order.guest_email : null}
                    </Box>
                  </TableCell>
                  <TableCell>
                    {formatAdminDate(order.created_at, adminLang)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={t(
                        `orders.gen3Fulfillment.${order.fulfillment_status}`,
                      )}
                      color={statusColor(order.fulfillment_status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={paymentLabel(
                        order.status,
                        language,
                        t("orders.gen3Expired"),
                      )}
                      color={order.status === "PAID" ? "success" : "default"}
                      size="small"
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </AdminFormSection>

        <AdminFormSection title={t("orders.orderItemsTitle")}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t("common.product")}</TableCell>
                  <TableCell>{t("orders.variant")}</TableCell>
                  <TableCell>{t("orders.unitPrice")}</TableCell>
                  <TableCell>{t("common.quantity")}</TableCell>
                  <TableCell>
                    {order.delivery_method === "PICKUP"
                      ? t("orders.pickedQty")
                      : t("orders.shippedQty")}
                  </TableCell>
                  <TableCell>{t("orders.lineSubtotal")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {order.commerce_order_items.map((item) => (
                  <TableRow key={item.variant_id}>
                    <TableCell>
                      {resolveLocalizedText(
                        item.product_name,
                        localeToLang(language),
                      )}
                    </TableCell>
                    <TableCell>{item.sku}</TableCell>
                    <TableCell>{money(item.unit_price)}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>
                      {item.fulfillment_type === "PHYSICAL" ? (
                        <Chip
                          label={`${item.shipped_quantity}/${item.quantity}`}
                          size="small"
                          color={
                            item.shipped_quantity === item.quantity
                              ? "success"
                              : "default"
                          }
                        />
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>{money(item.subtotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <div className="admin-order-summary">
            <Table size="small" className="admin-order-summary-table">
              <TableBody>
                <TableRow>
                  <TableCell>{tableLabel(t("orders.subtotalRow"))}</TableCell>
                  <TableCell align="right">{money(merchandise)}</TableCell>
                </TableRow>
                {Number(order.threshold_discount) > 0 && (
                  <TableRow className="admin-order-summary-discount">
                    <TableCell>{t("nav.thresholds")}</TableCell>
                    <TableCell align="right">
                      −{money(order.threshold_discount)}
                    </TableCell>
                  </TableRow>
                )}
                {Number(order.coupon_discount) > 0 && (
                  <TableRow className="admin-order-summary-discount">
                    <TableCell>{t("nav.coupons")}</TableCell>
                    <TableCell align="right">
                      −{money(order.coupon_discount)}
                    </TableCell>
                  </TableRow>
                )}
                {order.delivery_method === "SHIPPING" && (
                  <TableRow>
                    <TableCell>
                      {tableLabel(t("orders.shippingFeeRow"))}
                    </TableCell>
                    <TableCell align="right">
                      {money(order.shipping_fee)}
                    </TableCell>
                  </TableRow>
                )}
                <TableRow className="admin-order-summary-total">
                  <TableCell>{tableLabel(t("orders.totalRow"))}</TableCell>
                  <TableCell align="right">{money(order.total)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </AdminFormSection>

        {order.delivery_method === "SHIPPING" && (
          <OrderShipmentPanel order={order} onCreated={loadOrder} />
        )}
        {order.delivery_method === "PICKUP" && (
          <OrderPickupPanel order={order} onRecorded={loadOrder} />
        )}
        <OrderPayments orderId={order.id} />
        <ShippingAddress
          address={addressCard(order)}
          deliveryMethod={order.delivery_method}
          pickupPointSnapshot={order.pickup_point_snapshot}
        />
        <OrderDangerActions
          order={order}
          fulfillment={fulfillment}
          fulfillmentOptions={fulfillmentOptions}
          onFulfillmentChange={(value) =>
            setFulfillment(value as Gen3FulfillmentStatus)
          }
          onFulfillmentUpdate={() => void saveFulfillment()}
          priceEdit={
            order.status === "PENDING_PAYMENT" && !order.archived_at ? (
              <OrderPriceEdit
                key={`${order.total}-${order.shipping_fee}`}
                order={order}
                onSaved={() => {
                  void loadOrder();
                }}
              />
            ) : null
          }
          onUpdated={() => {
            void loadOrder();
          }}
          onHardDeleted={() =>
            router.push(adminHref(locale, "/admin/orders?view=archived"))
          }
        />
        {order.commerce_order_price_adjustments.length > 0 && (
          <AdminFormSection title={t("orders.priceRecordTitle")}>
            <Box sx={{ display: "grid", gap: 1.5 }}>
              {order.commerce_order_price_adjustments.map((row) => {
                const item = order.commerce_order_items.find(
                  (line) => line.variant_id === row.variant_id,
                );
                const direction =
                  Number(row.next_amount) < Number(row.original_amount)
                    ? t("orders.priceEditReduced")
                    : t("orders.priceEditIncreased");
                return (
                  <Box key={row.id}>
                    <Typography variant="subtitle2">
                      {row.kind === "SHIPPING"
                        ? t("orders.priceRecordShipping")
                        : `${item?.sku ?? t("orders.unitPrice")}`}
                    </Typography>
                    <Typography variant="body2">
                      {t("orders.priceEditRecorded", {
                        original: money(row.original_amount),
                        direction,
                        amount: money(
                          Math.abs(
                            Number(row.next_amount) -
                              Number(row.original_amount),
                          ),
                        ),
                        reason: row.reason,
                      })}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatAdminDate(row.created_at, adminLang)}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </AdminFormSection>
        )}
        <OrderEmails
          orderId={order.id}
          refreshKey={order.status + order.fulfillment_status + order.total}
        />
      </div>
    </AdminPage>
  );
}
