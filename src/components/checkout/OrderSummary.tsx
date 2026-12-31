"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Alert, Button, Collapse, TextField } from "@mui/material";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import ConfirmationNumberIcon from "@mui/icons-material/ConfirmationNumber";
import { formatMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";

export type ThresholdDisplay = {
  type: "applied" | "almost";
  siteWide: boolean;
  minOrder: number;
  offLabel: string;
  amount?: number;
  gap?: number;
};

interface OrderSummaryProps {
  subtotal: number;
  itemCount?: number;
  shipping: number;
  thresholdDiscount: number;
  couponDiscount: number;
  appliedCouponCode?: string;
  orderDiscount: number;
  taxAmount?: number;
  total: number;
  thresholdDisplay?: ThresholdDisplay | null;
  couponCode: string;
  onCouponCodeChange: (code: string) => void;
  onApplyCoupon: () => void;
  couponMessage?: string;
  applyingCoupon?: boolean;
  couponsEnabled?: boolean;
  placeOrderDisabled?: boolean;
  verification?: ReactNode;
  onPlaceOrder: () => void;
}

function PromoBanner({
  severity,
  icon,
  amount,
  desc,
}: {
  severity: "success" | "info";
  icon: ReactNode;
  amount?: string;
  desc: string;
}) {
  return (
    <Alert
      className="zivo-deal-pennant"
      severity={severity}
      icon={icon}
      sx={{ mb: 1.5, "& .MuiAlert-message": { width: "100%", py: 0.25 } }}
    >
      <div className="zivo-deal-pennant-matter">
        {amount ? (
          <span className="zivo-deal-pennant-sum">{amount}</span>
        ) : null}
        <span className="zivo-deal-pennant-blurb">{desc}</span>
      </div>
    </Alert>
  );
}

export default function OrderSummary({
  subtotal,
  itemCount,
  shipping,
  thresholdDiscount,
  couponDiscount,
  appliedCouponCode,
  orderDiscount,
  taxAmount = 0,
  total,
  thresholdDisplay,
  couponCode,
  onCouponCodeChange,
  onApplyCoupon,
  couponMessage,
  applyingCoupon,
  couponsEnabled = true,
  placeOrderDisabled = false,
  verification,
  onPlaceOrder,
}: OrderSummaryProps) {
  const t = useTranslations("bill");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);
  const [couponOpen, setCouponOpen] = useState(false);

  useEffect(() => {
    if (appliedCouponCode && couponDiscount > 0) {
      setCouponOpen(true);
    }
  }, [appliedCouponCode, couponDiscount]);

  const thresholdText = (() => {
    if (!thresholdDisplay) return null;
    const min = formatPrice(thresholdDisplay.minOrder);
    const off = thresholdDisplay.offLabel;
    if (thresholdDisplay.type === "applied") {
      return thresholdDisplay.siteWide
        ? t("settle.spendgateUsedStorefrontsiteBroad", { min, off })
        : t("settle.spendgateUsed", { min, off });
    }
    return thresholdDisplay.siteWide
      ? t("settle.spendgateNearlyStorefrontsiteBroad", {
          gap: formatPrice(thresholdDisplay.gap ?? 0),
          min,
          off,
        })
      : t("settle.spendgateNearly", {
          gap: formatPrice(thresholdDisplay.gap ?? 0),
          min,
          off,
        });
  })();

  return (
    <div className="zivo-settle-bandsec zivo-purchase-recap">
      <h2 className="zivo-bandsec-headingtext">{t("settle.purchaseRollup")}</h2>

      {thresholdDisplay && thresholdText && (
        <PromoBanner
          severity={thresholdDisplay.type === "applied" ? "success" : "info"}
          icon={<LocalOfferIcon fontSize="inherit" />}
          amount={
            thresholdDisplay.type === "applied"
              ? `−${
                  thresholdDiscount > 0
                    ? formatPrice(thresholdDiscount)
                    : thresholdDisplay.offLabel
                }`
              : undefined
          }
          desc={thresholdText}
        />
      )}

      {appliedCouponCode && couponDiscount > 0 && (
        <PromoBanner
          severity="success"
          icon={<ConfirmationNumberIcon fontSize="inherit" />}
          amount={`−${formatPrice(couponDiscount)}`}
          desc={t("settle.voucherUsed", { code: appliedCouponCode })}
        />
      )}

      <div className="zivo-recap-rank">
        <span>{t("bag.linesum")}</span>
        <span>{formatPrice(subtotal)}</span>
      </div>
      {thresholdDiscount > 0 && (
        <div className="zivo-recap-rank zivo-recap-rank-markdown">
          <span>{t("settle.spendgateMarkdown")}</span>
          <span>−{formatPrice(thresholdDiscount)}</span>
        </div>
      )}
      {couponDiscount > 0 && (
        <div className="zivo-recap-rank zivo-recap-rank-markdown">
          <span>{t("settle.voucherMarkdown")}</span>
          <span>−{formatPrice(couponDiscount)}</span>
        </div>
      )}
      {orderDiscount > 0 && thresholdDiscount <= 0 && couponDiscount <= 0 && (
        <div className="zivo-recap-rank zivo-recap-rank-markdown">
          <span>{t("settle.markdown")}</span>
          <span>−{formatPrice(orderDiscount)}</span>
        </div>
      )}
      <div className="zivo-recap-rank">
        <span>{t("bag.freight")}</span>
        <span>{formatPrice(shipping)}</span>
      </div>
      {taxAmount > 0 ? (
        <div className="zivo-recap-rank">
          <span>{t("purchases.levy")}</span>
          <span>{formatPrice(taxAmount)}</span>
        </div>
      ) : null}
      <div className="zivo-recap-split"></div>
      {typeof itemCount === "number" ? (
        <div className="zivo-recap-entryitem-tally">
          {t("bag.pickedEntryTally", { count: itemCount })}
        </div>
      ) : null}
      <div className="zivo-recap-grand">
        <span>{t("bag.sumall")}</span>
        <span>{formatPrice(total)}</span>
      </div>

      {verification}
      <Button
        variant="contained"
        fullWidth
        className="zivo-spot-purchase-ctl"
        disabled={placeOrderDisabled}
        onClick={onPlaceOrder}
      >
        {t("settle.spotPurchase")}
      </Button>

      {couponsEnabled ? (
        <div className="zivo-voucher-bandsec-soft">
          {!couponOpen ? (
            <button
              type="button"
              className="zivo-voucher-flip-anchor"
              onClick={() => setCouponOpen(true)}
            >
              {t("settle.holdVoucher")}
            </button>
          ) : (
            <Collapse in={couponOpen}>
              <div className="zivo-voucher-entrybox-rank">
                <TextField
                  size="small"
                  fullWidth
                  variant="standard"
                  placeholder={t("settle.voucherToken")}
                  value={couponCode}
                  onChange={(e) =>
                    onCouponCodeChange(e.target.value.toUpperCase())
                  }
                />
                <Button
                  size="small"
                  variant="text"
                  onClick={onApplyCoupon}
                  disabled={applyingCoupon || !couponCode.trim()}
                >
                  {t("settle.useVoucher")}
                </Button>
              </div>
              {couponMessage && (
                <p className="zivo-voucher-replynote zivo-voucher-replynote-fault">
                  {couponMessage}
                </p>
              )}
            </Collapse>
          )}
        </div>
      ) : null}
    </div>
  );
}
