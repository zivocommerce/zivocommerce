"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";

interface ProductPriceProps {
  price: number;
  salePrice?: number;
  stock?: number;
}

export default function ProductPrice({
  price,
  salePrice,
  stock = 1,
}: ProductPriceProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);

  if (stock === 0) {
    return null;
  }

  if (!(price > 0)) {
    return (
      <div className="zivo-shelf-cost">
        <span className="zivo-now-cost">{t("shelfitem.costOffline")}</span>
      </div>
    );
  }

  return (
    <div className="zivo-shelf-cost">
      <span className="zivo-now-cost">{formatPrice(salePrice ?? price)}</span>
      {salePrice !== undefined ? (
        <span className="zivo-sourceorig-cost">{formatPrice(price)}</span>
      ) : null}
    </div>
  );
}
