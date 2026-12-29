"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslations, useLocale } from "next-intl";
import Image from "next/image";
import { getCdnImageUrl, pickFirstImageKey } from "../../utils/cdn";
import type { CheckoutItem } from "../../utils/checkoutHelper";
import {
  formatLocalizedRecord,
  localeToLang,
  resolveLocalizedFromLocale,
} from "@/i18n/locales";
import {
  resolveEffectivePrice,
  type PromotionRecord,
  type PriceJson,
} from "@/lib/pricing/resolveEffectivePrice";
import { formatMoney, multiplyMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ExpandLess from "@mui/icons-material/ExpandLess";

const PREVIEW_LIMIT = 8;

interface OrderItemsProps {
  items: CheckoutItem[];
  promotions?: PromotionRecord[];
}

export default function OrderItems({
  items,
  promotions = [],
}: OrderItemsProps) {
  const t = useTranslations("bill");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);
  const lang = localeToLang(locale);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const hiddenCount = Math.max(0, items.length - PREVIEW_LIMIT);
  const visibleItems = useMemo(
    () => (showAllItems ? items : items.slice(0, PREVIEW_LIMIT)),
    [items, showAllItems],
  );

  return (
    <div className="zivo-settle-bandsec">
      <div
        onClick={() => isMobile && setIsExpanded(!isExpanded)}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: isMobile ? "pointer" : "default",
        }}
      >
        <h2 className="zivo-bandsec-headingtext" style={{ margin: 0 }}>
          {t("settle.purchaseEntries") || "Order Items"} ({items.length})
        </h2>
        {isMobile && (
          <span style={{ fontSize: "1.2rem" }}>{isExpanded ? "▼" : "▶"}</span>
        )}
      </div>
      {isExpanded && (
        <div
          className="zivo-purchase-entries-roster"
          style={{ marginTop: "12px" }}
        >
          {visibleItems.map((item) => {
            const parsedPrice = resolveEffectivePrice({
              productSlug: item.productSlug,
              price: item.variant.price as PriceJson,
              variantId: item.variantId,
              currency,
              promotions,
            }).effectivePrice;

            const productName =
              resolveLocalizedFromLocale(item.product.name, locale) ||
              t("bag.shelfitem");

            const variantText = formatLocalizedRecord(
              item.variant.attributes,
              lang,
            );

            const imageUrl = getCdnImageUrl(
              pickFirstImageKey(item.product.imageKeys),
              productName,
              { width: 60, height: 60 },
            );

            return (
              <div key={item.id} className="zivo-purchase-entryitem">
                <Image
                  src={imageUrl}
                  alt={productName}
                  width={60}
                  height={60}
                  className="zivo-entryitem-photo"
                />
                <div className="zivo-entryitem-facts">
                  <div className="zivo-entryitem-titletext">{productName}</div>
                  {variantText && (
                    <div className="zivo-entryitem-optionvar">
                      {variantText}
                    </div>
                  )}
                  <div className="zivo-entryitem-units">x{item.quantity}</div>
                </div>
                <span className="zivo-entryitem-cost">
                  {formatPrice(
                    multiplyMoney(Number(parsedPrice), item.quantity),
                  )}
                </span>
              </div>
            );
          })}
          {hiddenCount > 0 && (
            <button
              type="button"
              className="zivo-purchase-entries-flip"
              onClick={() => setShowAllItems((open) => !open)}
            >
              {showAllItems ? (
                <>
                  {t("settle.revealFewerEntries")}
                  <ExpandLess fontSize="inherit" />
                </>
              ) : (
                <>
                  {t("settle.revealExtraEntries", { count: hiddenCount })}
                  <ExpandMore fontSize="inherit" />
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
