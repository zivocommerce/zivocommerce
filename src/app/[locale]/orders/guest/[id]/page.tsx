"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/config/orderStatus";
import {
  formatPickupPointAddress,
  type PickupPointSnapshot,
} from "@/config/pickup";
import PageHero from "@/components/common/PageHero";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  guestOrderAccessUrl,
  readGuestOrderToken,
  saveGuestOrderToken,
} from "@/lib/checkout/guestOrderAccess";
import { localizedPath } from "@/i18n/localizedPath";
import {
  customerOrderStatus,
  type Gen3FulfillmentStatus,
} from "@/lib/commerce/gen3OrderStatus";
import { useOrderPayment } from "@/components/checkout/useOrderPayment";
import { getContinuePaymentPath } from "@/lib/payment/continuePayment";
import { formatMoney } from "@/utils/money";

type GuestOrderItem = {
  name?: unknown;
  sku?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type GuestShipment = {
  id: string;
  carrier: string;
  trackingNumber: string;
};

type GuestAddress = {
  firstName?: string;
  lastName?: string;
  addressLine1?: string;
  addressLine2?: string;
  district?: string;
  city?: string;
  province?: string;
  state?: string;
  postalCode?: string;
  zipCode?: string;
  country?: string;
  phoneNumber?: string;
  phone?: string;
};

type GuestOrder = {
  id: string;
  orderNumber?: string;
  status: "PAID" | "PENDING_PAYMENT" | "CANCELLED" | "EXPIRED";
  fulfillmentStatus?: string;
  currency: string;
  total: number;
  guestEmail: string;
  paymentMethod?: string | null;
  deliveryMethod?: "DIGITAL" | "SHIPPING" | "PICKUP";
  shippingFee?: number;
  thresholdDiscount?: number;
  couponDiscount?: number;
  shippingAddress?: GuestAddress | null;
  pickupPoint?: PickupPointSnapshot | null;
  items?: GuestOrderItem[];
  shipments?: GuestShipment[];
};

function isFulfillmentStatus(
  value: string | undefined,
): value is Gen3FulfillmentStatus {
  return (
    value === "UNFULFILLED" ||
    value === "PARTIALLY_SHIPPED" ||
    value === "SHIPPED" ||
    value === "READY_FOR_PICKUP" ||
    value === "FULFILLED"
  );
}

function formatGuestAddress(address: GuestAddress | null | undefined) {
  if (!address) return "";
  return [
    address.addressLine1,
    address.addressLine2,
    address.district,
    address.city,
    address.province || address.state,
    address.postalCode || address.zipCode,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export default function GuestOrderPage() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const token = search.get("token");
  return (
    <GuestOrderDetails
      key={JSON.stringify([id, token])}
      id={id}
      token={token}
    />
  );
}

function GuestOrderDetails({
  id,
  token,
}: {
  id: string;
  token: string | null;
}) {
  const locale = useLocale();
  const t = useTranslations("bill");
  const [result, setResult] = useState<{
    order: GuestOrder;
    link: string;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const order = result?.order;
  const lang = localeToLang(locale);
  const money = (amount: number) =>
    formatMoney(amount, order?.currency || "USD", locale);
  const items = order?.items ?? [];
  const shipments = order?.shipments ?? [];
  const { field: payment, canPay } = useOrderPayment(
    order?.status === "PENDING_PAYMENT" ? order.id : undefined,
    order?.paymentMethod,
    (paymentMethod) =>
      setResult((current) =>
        current && current.order.id === id
          ? { ...current, order: { ...current.order, paymentMethod } }
          : current,
      ),
    token || (order ? readGuestOrderToken(id) : null),
  );
  const fulfillment = isFulfillmentStatus(order?.fulfillmentStatus)
    ? order.fulfillmentStatus
    : "UNFULFILLED";
  const displayStatus = order
    ? customerOrderStatus(order.status, fulfillment)
    : null;
  const address = formatGuestAddress(order?.shippingAddress);
  const recipient = [
    order?.shippingAddress?.firstName,
    order?.shippingAddress?.lastName,
  ]
    .filter(Boolean)
    .join(" ");
  const phone =
    order?.shippingAddress?.phoneNumber || order?.shippingAddress?.phone;
  const subtotal = items.reduce((sum, item) => sum + Number(item.subtotal), 0);

  useEffect(() => {
    let active = true;
    async function load() {
      const accessToken = token || readGuestOrderToken(id);
      if (!accessToken) return setFailed(true);
      const { data, error } = await getGen3BrowserClient().rpc(
        "read_guest_order",
        { target_id: id, access_token: accessToken },
      );
      if (!active) return;
      if (error || !data) return setFailed(true);
      saveGuestOrderToken(id, accessToken);
      setResult({
        order: data as GuestOrder,
        link: guestOrderAccessUrl(locale, id, accessToken),
      });
    }
    void load().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [id, token, locale]);

  async function copyLink() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.link);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }

  return (
    <>
      <PageHero title={t("settle.anonPurchaseAcked")} />
      <div className="zivo-guest-order">
        {failed ? (
          <p role="alert">{t("settle.anonPurchaseBadAnchor")}</p>
        ) : !order ? (
          <p role="status">{t("purchases.waiting")}</p>
        ) : null}
        {order && result && (
          <section aria-label={t("purchases.purchaseSpec")}>
            <header>
              <div>
                <p>{t("purchases.purchaseSerial")}</p>
                <h2>{order.orderNumber || order.id}</h2>
              </div>
              <span
                className="zivo-guest-order-status"
                data-status={order.status}
              >
                {order.status === "PAID"
                  ? getPaymentStatusLabel("PAID", lang)
                  : getOrderStatusLabel(order.status, lang)}
              </span>
            </header>
            <dl>
              <div>
                <dt>{t("settle.anonMail")}</dt>
                <dd>{order.guestEmail}</dd>
              </div>
              {order.status === "PAID" && displayStatus ? (
                <div>
                  <dt>{t("purchases.purchasePhase")}</dt>
                  <dd>{getOrderStatusLabel(displayStatus, lang)}</dd>
                </div>
              ) : null}
              {payment ? (
                <div>
                  <dt>{t("purchases.tenderWay")}</dt>
                  <dd>{payment}</dd>
                </div>
              ) : null}
            </dl>
            {items.length ? (
              <div className="zivo-guest-order-items">
                <h3>{t("purchases.purchaseEntries")}</h3>
                <ul>
                  {items.map((item, index) => {
                    const name =
                      resolveLocalizedText(item.name, lang) ||
                      item.sku ||
                      t("bag.shelfitem");
                    return (
                      <li key={`${item.sku || name}-${index}`}>
                        <div>
                          <strong>{name}</strong>
                          <span>
                            {money(Number(item.unitPrice))} × {item.quantity}
                          </span>
                        </div>
                        <span>{money(Number(item.subtotal))}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            <dl className="zivo-guest-order-recap">
              {items.length ? (
                <div>
                  <dt>{t("purchases.linesum")}</dt>
                  <dd>{money(subtotal)}</dd>
                </div>
              ) : null}
              {Number(order.thresholdDiscount) > 0 ? (
                <div>
                  <dt>{t("purchases.spendgateMarkdown")}</dt>
                  <dd>−{money(Number(order.thresholdDiscount))}</dd>
                </div>
              ) : null}
              {Number(order.couponDiscount) > 0 ? (
                <div>
                  <dt>{t("purchases.markdown")}</dt>
                  <dd>−{money(Number(order.couponDiscount))}</dd>
                </div>
              ) : null}
              {order.deliveryMethod === "SHIPPING" ? (
                <div>
                  <dt>{t("purchases.freight")}</dt>
                  <dd>{money(Number(order.shippingFee) || 0)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{t("purchases.sumall")}</dt>
                <dd>
                  <strong>{money(Number(order.total))}</strong>
                </dd>
              </div>
            </dl>
            {order.deliveryMethod === "SHIPPING" && address ? (
              <div className="zivo-guest-order-place">
                <h3>{t("purchases.freightLocus")}</h3>
                <p>
                  {recipient ? (
                    <>
                      {recipient}
                      <br />
                    </>
                  ) : null}
                  {address}
                  {phone ? (
                    <>
                      <br />
                      {phone}
                    </>
                  ) : null}
                </p>
              </div>
            ) : null}
            {order.deliveryMethod === "PICKUP" && order.pickupPoint ? (
              <div className="zivo-guest-order-place">
                <h3>{t("purchases.collectSpot")}</h3>
                <p>
                  {order.pickupPoint.name}
                  <br />
                  {formatPickupPointAddress(order.pickupPoint)}
                </p>
              </div>
            ) : null}
            {shipments.length ? (
              <div className="zivo-guest-order-place">
                <h3>{t("purchases.freightFacts")}</h3>
                {shipments.map((shipment) => (
                  <p key={shipment.id}>
                    {t("purchases.hauler")}: {shipment.carrier}
                    <br />
                    {t("purchases.parcelSerial")}: {shipment.trackingNumber}
                  </p>
                ))}
              </div>
            ) : null}
            <footer>
              <p>{t("settle.anonHoldontoCurrentoneAnchor")}</p>
              <div className="zivo-guest-order-actions">
                {canPay && (
                  <a
                    href={localizedPath(
                      locale,
                      getContinuePaymentPath(order.id, order.paymentMethod),
                    )}
                  >
                    {t("settle.anonProceedTender")}
                  </a>
                )}
                <button type="button" onClick={copyLink}>
                  {t("settle.anonDuplicatePurchaseAnchor")}
                </button>
              </div>
              <div role="status">
                {copy === "copied" && t("settle.anonPurchaseAnchorDuplicated")}
                {copy === "manual" && (
                  <label>
                    {t("settle.anonDuplicateByhand")}
                    <input
                      readOnly
                      value={result.link}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  </label>
                )}
              </div>
            </footer>
          </section>
        )}
      </div>
    </>
  );
}
