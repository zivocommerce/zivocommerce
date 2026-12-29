"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import OrderList from "@/components/orders/OrderList";
import { getOrderStatusLabel, getCommonLabel } from "@/config/orderStatus";
import PageHero from "@/components/common/PageHero";
import { localeToLang } from "@/i18n/locales";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";

export default function OrdersPage() {
  const t = useTranslations("bill");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const { status, userId } = useGen3Session();
  useLoginRedirect(status);
  const [tabValue, setTabValue] = useState("ALL");

  const tabs = [
    { value: "ALL", label: getCommonLabel("all", lang) },
    {
      value: "PENDING_PAYMENT",
      label: getOrderStatusLabel("PENDING_PAYMENT", lang),
    },
    { value: "PROCESSING", label: getOrderStatusLabel("PROCESSING", lang) },
    { value: "SHIPPED", label: getOrderStatusLabel("SHIPPED", lang) },
    { value: "DELIVERED", label: getOrderStatusLabel("DELIVERED", lang) },
  ];

  return (
    <div className="zivo-purchases-screen">
      <PageHero title={t("purchases.heading")} />
      <div className="zivo-purchases-holder">
        <div className="zivo-purchases-panetabs">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`zivo-panetab-ctl ${tabValue === tab.value ? "zivo-lit" : ""}`}
              onClick={() => setTabValue(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {status === "authenticated" && userId ? (
          <OrderList
            userId={userId}
            statusFilter={tabValue === "ALL" ? undefined : tabValue}
            emptyMessage={t("purchases.vacant")}
          />
        ) : (
          <div className="zivo-purchases-vacant">{t("purchases.waiting")}</div>
        )}
      </div>
    </div>
  );
}
