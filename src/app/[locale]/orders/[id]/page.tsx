"use client";

import { StoreTime } from "@/components/StoreTime";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import PageHero from "@/components/common/PageHero";
import OrderDetailSkeleton from "@/components/user/skeleton/OrderDetailSkeleton";
import Gen3OrderReturns from "@/components/returns/Gen3OrderReturns";
import { useAfterSalesEnabled } from "@/components/AfterSalesProvider";
import {
  returnableQuantity,
  returnWindowStart,
} from "@/lib/returns/returnWindow";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { getGen3Order } from "@/lib/commerce/gen3Checkout";
import {
  customerOrderStatus,
  type Gen3FulfillmentStatus,
} from "@/lib/commerce/gen3OrderStatus";
import {
  getOrderStatusColor,
  getOrderStatusLabel,
  getPaymentStatusLabel,
  type PaymentStatus,
} from "@/config/orderStatus";
import {
  formatPickupPointAddress,
  type PickupPointSnapshot,
} from "@/config/pickup";
import { getContinuePaymentPath } from "@/lib/payment/continuePayment";
import { useOrderPayment } from "@/components/checkout/useOrderPayment";
import { localizedPath } from "@/i18n/localizedPath";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { getCdnImageUrl } from "@/utils/cdn";
import { formatMoney } from "@/utils/money";
import { startNavigationProgress } from "@/utils/navigationProgress";

type DetailItem = {
  variant_id: string;
  sku: string;
  product_name: Record<string, string>;
  image_key: string | null;
  quantity: number;
  shipped_quantity: number;
  unit_price: number;
  subtotal: number;
  fulfillment_type: "DIGITAL" | "PHYSICAL";
  return_policy: "STANDARD" | "NOT_RETURNABLE";
};

type DetailOrder = {
  id: string;
  order_number: string;
  status: "PENDING_PAYMENT" | "PAID" | "CANCELLED" | "EXPIRED";
  currency: string;
  total: number;
  created_at: string;
  payment_method: string | null;
  delivery_method: "DIGITAL" | "SHIPPING" | "PICKUP";
  shipping_fee: number;
  threshold_discount: number;
  coupon_discount: number;
  shipping_address: Record<string, string> | null;
  billing_address: Record<string, string> | null;
  pickup_point_snapshot: PickupPointSnapshot | null;
  fulfillment_status: Gen3FulfillmentStatus;
  shipped_at: string | null;
  fulfilled_at: string | null;
  commerce_order_items: DetailItem[];
  commerce_shipments: Array<{
    id: string;
    carrier: string;
    tracking_number: string;
    shipped_at: string | null;
  }>;
};

function paymentLabelStatus(status: DetailOrder["status"]): PaymentStatus {
  if (status === "PAID") return "PAID";
  if (status === "CANCELLED" || status === "EXPIRED") return "CANCELLED";
  return "PENDING";
}

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("bill");
  const lang = localeToLang(locale);
  const { status: authStatus, userId } = useGen3Session();
  useLoginRedirect(authStatus);
  const afterSalesEnabled = useAfterSalesEnabled();
  const [order, setOrder] = useState<DetailOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const { field: payment, canPay } = useOrderPayment(
    order?.status === "PENDING_PAYMENT" ? order.id : undefined,
    order?.payment_method,
    (payment_method) =>
      setOrder((current) =>
        current?.id === id ? { ...current, payment_method } : current,
      ),
  );

  useEffect(() => {
    if (!id || !userId || authStatus !== "authenticated") return;
    let active = true;
    void getGen3Order(getGen3BrowserClient(), id, userId).then((result) => {
      if (!active) return;
      if (result.error || !result.data) {
        setMissing(true);
        return;
      }
      setOrder(result.data as DetailOrder);
    });
    return () => {
      active = false;
    };
  }, [authStatus, id, userId]);

  if (
    authStatus === "authenticated" &&
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id ?? "")
  ) {
    return (
      <div className="zivo-purchase-specsheet-screen">
        <PageHero title={t("purchases.purchaseSpec")} />
        <div className="zivo-purchase-specsheet-holder">
          <p>{t("purchases.missing")}</p>
        </div>
      </div>
    );
  }

  if (!order || authStatus !== "authenticated") {
    return (
      <div className="zivo-purchase-specsheet-screen">
        <PageHero title={t("purchases.purchaseSpec")} />
        <div className="zivo-purchase-specsheet-holder">
          {missing ? <p>{t("purchases.missing")}</p> : <OrderDetailSkeleton />}
        </div>
      </div>
    );
  }

  const displayStatus = customerOrderStatus(
    order.status,
    order.fulfillment_status,
  );
  const money = (amount: number) => formatMoney(amount, order.currency, locale);

  const shipping = order.shipping_address;
  const address = [
    shipping?.addressLine1,
    shipping?.addressLine2,
    shipping?.district,
    shipping?.city,
    shipping?.province || shipping?.state,
    shipping?.postalCode || shipping?.zipCode,
    shipping?.country,
  ]
    .filter(Boolean)
    .join(", ");
  const returnStart = returnWindowStart(order);
  const returnItems = order.commerce_order_items.map((item) => ({
    ...item,
    quantity: returnableQuantity(order.fulfillment_status, item),
  }));
  const subtotal = order.commerce_order_items.reduce(
    (sum, item) => sum + Number(item.subtotal),
    0,
  );

  return (
    <div className="zivo-purchase-specsheet-screen">
      <PageHero title={t("purchases.purchaseSpec")} />
      <div className="zivo-purchase-specsheet-holder">
        <button
          type="button"
          className="zivo-prior-ctl"
          onClick={() => {
            startNavigationProgress();
            router.push(localizedPath(locale, "/orders"));
          }}
        >
          ← {t("purchases.returnTowardRoster")}
        </button>

        {canPay ? (
          <div className="zivo-purchase-waiting-tender-pennant">
            <div className="zivo-purchase-waiting-tender-wording">
              <strong>{t("purchases.waitingTenderHeading")}</strong>
              <span>{t("purchases.waitingTenderCue")}</span>
            </div>
            <button
              type="button"
              className="zivo-purchase-proceed-tender-ctl"
              disabled={continuing}
              onClick={() => {
                setContinuing(true);
                startNavigationProgress();
                router.push(
                  localizedPath(
                    locale,
                    getContinuePaymentPath(order.id, order.payment_method),
                  ),
                );
              }}
            >
              {continuing
                ? t("purchases.proceedTenderWaiting")
                : t("purchases.proceedTender")}
            </button>
          </div>
        ) : null}

        <div className="zivo-purchase-specsheet-matter">
          <div className="zivo-purchase-west">
            <div className="zivo-purchase-bandsec">
              <h2 className="zivo-bandsec-headingtext">
                {t("purchases.purchaseEntries")} (
                {order.commerce_order_items.length})
              </h2>
              <div className="zivo-purchase-facts-gridtable">
                <div className="zivo-purchase-facts-rank">
                  <span className="zivo-purchase-facts-caption">
                    {t("purchases.purchaseSerial")}
                  </span>
                  <span className="zivo-purchase-facts-datum">
                    {order.order_number}
                  </span>
                </div>
                <div className="zivo-purchase-facts-rank">
                  <span className="zivo-purchase-facts-caption">
                    {t("purchases.purchaseClock")}
                  </span>
                  <span className="zivo-purchase-facts-datum">
                    <StoreTime value={order.created_at} />
                  </span>
                </div>
                <div className="zivo-purchase-facts-rank">
                  <span className="zivo-purchase-facts-caption">
                    {t("purchases.purchasePhase")}
                  </span>
                  <span className="zivo-purchase-facts-datum">
                    <span
                      className="zivo-purchase-phase-chipmark"
                      style={{
                        backgroundColor: getOrderStatusColor(displayStatus),
                      }}
                    >
                      {getOrderStatusLabel(displayStatus, lang)}
                    </span>
                  </span>
                </div>
                <div className="zivo-purchase-facts-rank">
                  <span className="zivo-purchase-facts-caption">
                    {t("purchases.tenderPhase")}
                  </span>
                  <span className="zivo-purchase-facts-datum">
                    {getPaymentStatusLabel(
                      paymentLabelStatus(order.status),
                      lang,
                    )}
                  </span>
                </div>
                {payment ? (
                  <div className="zivo-purchase-facts-rank">
                    <span className="zivo-purchase-facts-caption">
                      {t("purchases.tenderWay")}
                    </span>
                    <span className="zivo-purchase-facts-datum">{payment}</span>
                  </div>
                ) : null}
              </div>
              <div className="zivo-purchase-entries">
                {order.commerce_order_items.map((item) => {
                  const name =
                    resolveLocalizedText(item.product_name, lang) || "Product";
                  return (
                    <div
                      key={item.variant_id}
                      className="zivo-purchase-entryitem"
                    >
                      <div className="zivo-entryitem-photo-lane">
                        {item.image_key ? (
                          <Image
                            src={getCdnImageUrl(item.image_key, name)}
                            alt={name}
                            width={60}
                            height={60}
                            className="zivo-entryitem-photo"
                          />
                        ) : null}
                      </div>
                      <div className="zivo-entryitem-facts-lane">
                        <div className="zivo-entryitem-titletext">{name}</div>
                        <div className="zivo-entryitem-cost-units">
                          {money(Number(item.unit_price))} x {item.quantity}
                          {order.delivery_method === "PICKUP" &&
                          item.fulfillment_type === "PHYSICAL"
                            ? ` · ${t("purchases.collectedQty", {
                                collected: item.shipped_quantity ?? 0,
                                total: item.quantity,
                              })}`
                            : null}
                        </div>
                      </div>
                      <div className="zivo-entryitem-grand-lane">
                        {money(Number(item.subtotal))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="zivo-purchase-recap">
                <div className="zivo-recap-rank">
                  <span>{t("purchases.linesum")}</span>
                  <span>{money(subtotal)}</span>
                </div>
                {order.threshold_discount > 0 ? (
                  <div className="zivo-recap-rank zivo-recap-rank-markdown">
                    <span>{t("purchases.spendgateMarkdown")}</span>
                    <span>−{money(order.threshold_discount)}</span>
                  </div>
                ) : null}
                {order.coupon_discount > 0 ? (
                  <div className="zivo-recap-rank zivo-recap-rank-markdown">
                    <span>{t("purchases.markdown")}</span>
                    <span>−{money(order.coupon_discount)}</span>
                  </div>
                ) : null}
                {order.delivery_method === "SHIPPING" ? (
                  <div className="zivo-recap-rank">
                    <span>{t("purchases.freight")}</span>
                    <span>{money(order.shipping_fee)}</span>
                  </div>
                ) : null}
                <div className="zivo-recap-grand">
                  <span>{t("purchases.sumall")}</span>
                  <span>{money(order.total)}</span>
                </div>
              </div>
            </div>
            {order.commerce_shipments.length > 0 ? (
              <div className="zivo-purchase-bandsec">
                <h2 className="zivo-bandsec-headingtext">
                  {t("purchases.freightFacts")}
                </h2>
                {order.commerce_shipments.map((shipment) => (
                  <div
                    key={shipment.id}
                    className="zivo-purchase-facts-gridtable"
                  >
                    <div className="zivo-purchase-facts-rank">
                      <span className="zivo-purchase-facts-caption">
                        {t("purchases.hauler")}
                      </span>
                      <span className="zivo-purchase-facts-datum">
                        {shipment.carrier}
                      </span>
                    </div>
                    <div className="zivo-purchase-facts-rank">
                      <span className="zivo-purchase-facts-caption">
                        {t("purchases.parcelSerial")}
                      </span>
                      <span className="zivo-purchase-facts-datum">
                        {shipment.tracking_number}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div className="zivo-purchase-east">
            <div className="zivo-purchase-bandsec">
              <h2 className="zivo-bandsec-headingtext">
                {order.delivery_method === "PICKUP"
                  ? t("purchases.collectSpot")
                  : order.delivery_method === "DIGITAL"
                    ? t("purchases.fileHandoff")
                    : t("purchases.freightLocus")}
              </h2>
              {order.delivery_method === "PICKUP" &&
              order.pickup_point_snapshot ? (
                <p>
                  {order.pickup_point_snapshot.name}
                  <br />
                  {formatPickupPointAddress(order.pickup_point_snapshot)}
                </p>
              ) : address ? (
                <p>
                  {[shipping?.firstName, shipping?.lastName]
                    .filter(Boolean)
                    .join(" ")}
                  <br />
                  {address}
                  {shipping?.phoneNumber || shipping?.phone ? (
                    <>
                      <br />
                      {shipping.phoneNumber || shipping.phone}
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
            {order.billing_address ? (
              <div className="zivo-purchase-bandsec">
                <h2 className="zivo-bandsec-headingtext">
                  {t("purchases.invoiceLocus")}
                </h2>
                <p>
                  {[
                    order.billing_address.firstName,
                    order.billing_address.lastName,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  <br />
                  {[
                    order.billing_address.addressLine1,
                    order.billing_address.addressLine2,
                    order.billing_address.district,
                    order.billing_address.city,
                    order.billing_address.province,
                    order.billing_address.postalCode,
                    order.billing_address.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  {order.billing_address.phoneNumber ? (
                    <>
                      <br />
                      {order.billing_address.phoneNumber}
                    </>
                  ) : null}
                </p>
              </div>
            ) : null}
            {afterSalesEnabled &&
            userId &&
            order.status === "PAID" &&
            returnStart &&
            returnItems.some(
              (item) =>
                item.fulfillment_type === "PHYSICAL" && item.quantity > 0,
            ) ? (
              <Gen3OrderReturns
                orderId={order.id}
                ownerId={userId}
                windowStart={returnStart}
                items={returnItems}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
