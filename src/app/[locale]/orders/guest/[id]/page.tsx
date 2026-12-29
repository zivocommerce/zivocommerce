"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { localeToLang } from "@/i18n/locales";
import { getOrderStatusLabel } from "@/config/orderStatus";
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
  status: string;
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
      <main className="zivo-axisx-self zivo-peak-wide-3xl zivo-gap-axisy-4 zivo-padx-4 zivo-pady-8">
        {failed && <p role="alert">{t("settle.anonPurchaseBadAnchor")}</p>}
        {order && result && (
          <section className="zivo-gap-axisy-2">
            <p>{order.orderNumber || order.id}</p>
            <p>{order.guestEmail}</p>
            <p>{order.status}</p>
            {order.status === "PAID" &&
              order.fulfillmentStatus === "READY_FOR_PICKUP" && (
                <p>
                  {getOrderStatusLabel(
                    "READY_FOR_PICKUP",
                    localeToLang(locale),
                  )}
                </p>
              )}
            <p>
              {new Intl.NumberFormat(locale, {
                style: "currency",
                currency: order.currency,
              }).format(Number(order.total))}
            </p>
            <div className="zivo-gap-axisy-2 zivo-curved-largeish zivo-rim zivo-pad-four">
              <p>{t("settle.anonHoldontoCurrentoneAnchor")}</p>
              <button
                type="button"
                className="zivo-ink-stroke"
                onClick={copyLink}
              >
                {t("settle.anonDuplicatePurchaseAnchor")}
              </button>
              <div role="status">
                {copy === "copied" && t("settle.anonPurchaseAnchorDuplicated")}
                {copy === "manual" && (
                  <label>
                    {t("settle.anonDuplicateByhand")}
                    <input
                      className="zivo-wide-entire"
                      readOnly
                      value={result.link}
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  </label>
                )}
              </div>
            </div>
            {order.status === "PENDING_PAYMENT" &&
              continuePaymentMethod(order.paymentMethod) && (
                <a
                  className="zivo-ink-stroke"
                  href={`${localizedPath(locale, getContinuePaymentPath(order.id, order.paymentMethod))}`}
                >
                  {t("settle.anonProceedTender")}
                </a>
              )}
          </section>
        )}
      </main>
    </>
  );
}
