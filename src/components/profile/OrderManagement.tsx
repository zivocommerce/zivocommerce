"use client";

import { useTranslations, useLocale } from "next-intl";
import { useState } from "react";
import OrderList from "../orders/OrderList";
import { getOrderStatusLabel, getCommonLabel } from "@/config/orderStatus";
import { localeToLang } from "@/i18n/localeRegistry";

export default function OrderManagement({ userId }: { userId: string }) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const lang = localeToLang(locale);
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
    <div className="zivo-persona-matter">
      <h5 className="zivo-persona-bandsec-headingtext">
        {t("persona.purchaseAdminpanel")}
      </h5>
      <div className="zivo-purchases-panetabs">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            className={`zivo-panetab-ctl ${tabValue === tab.value ? "zivo-lit" : ""}`}
            onClick={() => setTabValue(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <OrderList
        userId={userId}
        statusFilter={tabValue === "ALL" ? undefined : tabValue}
        emptyMessage={t("persona.nonePurchases")}
      />
    </div>
  );
}
