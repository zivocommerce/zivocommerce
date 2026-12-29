"use client";

import { StoreTime } from "@/components/StoreTime";
import { localizedPath } from "@/i18n/localizedPath";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { startNavigationProgress } from "@/utils/navigationProgress";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  listGen3OrderCards,
  type Gen3OrderCard,
} from "@/lib/commerce/gen3Checkout";
import { customerOrderStatus } from "@/lib/commerce/gen3OrderStatus";
import {
  continuePaymentMethod,
  getContinuePaymentPath,
} from "@/lib/payment/continuePayment";
import { getCdnImageUrl } from "@/utils/cdn";
import { getOrderStatusLabel, getOrderStatusColor } from "@/config/orderStatus";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import OrderListSkeleton from "@/components/user/skeleton/OrderListSkeleton";
import { formatMoney } from "@/utils/money";
import { publicOrderNumber } from "@/lib/commerce/orderNumber";

const ORDER_LIST_PAGE_SIZE = 50;

export default function OrderList({
  userId,
  statusFilter,
  emptyMessage = "No orders",
}: {
  userId: string;
  statusFilter?: string;
  emptyMessage?: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("bill");
  const lang = localeToLang(locale);
  const frontend = useTranslations("frontend");
  const [orders, setOrders] = useState<Gen3OrderCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [viewingOrderId, setViewingOrderId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      try {
        const client = getGen3BrowserClient();
        const results = new Map<string, Gen3OrderCard>();
        for (let offset = 0; active; offset += ORDER_LIST_PAGE_SIZE) {
          const { data, error } = await listGen3OrderCards(
            client,
            userId,
            offset,
            ORDER_LIST_PAGE_SIZE,
          );
          if (!active) return;
          if (error) throw error;
          for (const row of data) results.set(row.id, row);
          if (data.length < ORDER_LIST_PAGE_SIZE) break;
        }
        if (active) setOrders([...results.values()]);
      } catch (error) {
        if (!active) return;
        console.error("Failed to load order history:", error);
        setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadOrders();
    return () => {
      active = false;
    };
  }, [userId]);

  const filtered = orders
    .map((order) => ({
      order,
      status: customerOrderStatus(order.status, order.fulfillment_status),
    }))
    .filter(
      ({ status }) =>
        !statusFilter ||
        statusFilter === status ||
        (statusFilter === "PROCESSING" && status === "READY_FOR_PICKUP") ||
        (statusFilter === "SHIPPED" && status === "PARTIALLY_SHIPPED"),
    );

  if (loading) return <OrderListSkeleton count={3} />;
  if (failed)
    return (
      <div className="zivo-purchases-vacant" role="alert">
        {frontend("shared.fault")}
      </div>
    );
  if (!filtered.length)
    return <div className="zivo-purchases-vacant">{emptyMessage}</div>;

  return (
    <div className="zivo-purchases-roster">
      {filtered.map(({ order, status }) => {
        const statusLabel = getOrderStatusLabel(status, lang);
        const statusColor = getOrderStatusColor(status);
        return (
          <div key={order.id} className="zivo-purchase-tile">
            <div className="zivo-purchase-tile-crest">
              <div className="zivo-purchase-tile-facts">
                <div className="zivo-purchase-num">
                  {t("purchases.purchaseSerial")}: {publicOrderNumber(order)}
                </div>
                <div className="zivo-purchase-daystamp">
                  <StoreTime value={order.created_at} />
                </div>
              </div>
              <span
                className="zivo-purchase-phase"
                style={{ backgroundColor: statusColor }}
              >
                {statusLabel}
              </span>
            </div>
            <div className="zivo-purchase-entries-glance">
              {order.commerce_order_items.map((item) => {
                const name =
                  resolveLocalizedText(item.product_name, lang) || "Product";
                const imageKey = item.image_key;
                return (
                  <div
                    key={item.variant_id}
                    className="zivo-purchase-entryitem-glance"
                  >
                    <div className="zivo-entryitem-glance-photo">
                      {imageKey && (
                        <Image
                          src={getCdnImageUrl(imageKey, name)}
                          alt={name}
                          width={50}
                          height={50}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                      )}
                    </div>
                    <div className="zivo-entryitem-glance-facts">
                      <div className="zivo-entryitem-glance-titletext">
                        {name}
                      </div>
                      <div className="zivo-entryitem-glance-specsheets">
                        {formatMoney(item.unit_price, order.currency, locale)} x{" "}
                        {item.quantity} ={" "}
                        {formatMoney(item.subtotal, order.currency, locale)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="zivo-purchase-tile-basebar">
              <div className="zivo-purchase-grand">
                {formatMoney(order.total, order.currency, locale)}
              </div>
              <div className="zivo-purchase-tile-acts">
                {order.status === "PENDING_PAYMENT" &&
                continuePaymentMethod(order.payment_method) ? (
                  <button
                    type="button"
                    className="zivo-proceed-tender-ctl"
                    disabled={Boolean(payingOrderId || viewingOrderId)}
                    aria-busy={payingOrderId === order.id}
                    onClick={() => {
                      if (payingOrderId || viewingOrderId) return;
                      setPayingOrderId(order.id);
                      startNavigationProgress();
                      router.push(
                        localizedPath(
                          locale,
                          getContinuePaymentPath(
                            order.id,
                            order.payment_method,
                          ),
                        ),
                      );
                    }}
                  >
                    {payingOrderId === order.id
                      ? t("purchases.proceedTenderWaiting")
                      : t("purchases.proceedTender")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="zivo-lookat-specsheet-ctl"
                  disabled={Boolean(payingOrderId || viewingOrderId)}
                  aria-busy={viewingOrderId === order.id}
                  onClick={() => {
                    if (payingOrderId || viewingOrderId) return;
                    setViewingOrderId(order.id);
                    router.push(localizedPath(locale, `/orders/${order.id}`));
                  }}
                >
                  {viewingOrderId === order.id
                    ? t("purchases.lookatSpecWaiting")
                    : t("purchases.lookatSpec")}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
