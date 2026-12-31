"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localeToLang } from "@/i18n/locales";
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/config/orderStatus";
import PageHero from "@/components/common/PageHero";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  guestOrderAccessUrl,
  readGuestOrderToken,
  saveGuestOrderToken,
} from "@/lib/checkout/guestOrderAccess";
import { localizedPath } from "@/i18n/localizedPath";
import {
  continuePaymentMethod,
  getContinuePaymentPath,
} from "@/lib/payment/continuePayment";

type GuestOrder = {
  id: string;
  orderNumber?: string;
  status: "PAID" | "PENDING_PAYMENT" | "CANCELLED" | "EXPIRED";
  fulfillmentStatus?: string;
  currency: string;
  total: number;
  guestEmail: string;
  paymentMethod?: string | null;
};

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
              {order.status === "PAID" &&
                order.fulfillmentStatus === "READY_FOR_PICKUP" && (
                  <div>
                    <dt>{t("purchases.purchasePhase")}</dt>
                    <dd>{getOrderStatusLabel("READY_FOR_PICKUP", lang)}</dd>
                  </div>
                )}
              <div>
                <dt>{t("purchases.sumall")}</dt>
                <dd>
                  <strong>
                    {new Intl.NumberFormat(lang, {
                      style: "currency",
                      currency: order.currency,
                    }).format(Number(order.total))}
                  </strong>
                </dd>
              </div>
            </dl>
            <footer>
              <p>{t("settle.anonHoldontoCurrentoneAnchor")}</p>
              <div className="zivo-guest-order-actions">
                {order.status === "PENDING_PAYMENT" &&
                  continuePaymentMethod(order.paymentMethod) && (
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
