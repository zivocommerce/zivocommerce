"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconButton, Tooltip, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import ListPanelSkeleton from "@/components/user/skeleton/ListPanelSkeleton";
import { resolveLocalizedFromLocale } from "@/i18n/locales";
import {
  listMyCoupons,
  type ListedCoupon,
  type MyCouponLists,
} from "@/lib/pricing/listMyCoupons";
import { formatMoney } from "@/utils/money";

function ticketFigure(coupon: ListedCoupon, currency: string): string {
  if (coupon.type === "PERCENTAGE") {
    return `${coupon.value}%`;
  }
  const amount = Number.isInteger(coupon.value)
    ? String(coupon.value)
    : coupon.value.toFixed(2);
  if (currency === "EUR") return `€${amount}`;
  if (currency === "HKD") return `HK$${amount}`;
  return `$${amount}`;
}

function formatDay(iso: string, locale: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale, { timeZone });
}

function CouponCard({
  coupon,
  copied,
  onCopy,
}: {
  coupon: ListedCoupon;
  copied: boolean;
  onCopy: (code: string) => void;
}) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const name = resolveLocalizedFromLocale(coupon.name, locale) || coupon.code;
  const description = coupon.description
    ? resolveLocalizedFromLocale(coupon.description, locale)
    : "";
  const benefit = ticketFigure(coupon, currency);
  const { timezone } = useSiteSettings();
  const start = formatDay(coupon.startDate, locale, timezone);
  const end = formatDay(coupon.endDate, locale, timezone);
  const meta = [
    start && end ? t("persona.voucherOkthroughUntil", { start, end }) : "",
    coupon.minOrderAmount
      ? t("persona.voucherFloorPurchase", {
          amount: formatMoney(coupon.minOrderAmount, currency),
        })
      : "",
    coupon.type === "PERCENTAGE" && coupon.maxDiscountAmount
      ? t("persona.voucherPeakMarkdown", {
          amount: formatMoney(coupon.maxDiscountAmount, currency),
        })
      : "",
  ].filter(Boolean);

  return (
    <article className="zivo-voucher-casefile">
      <div className="zivo-voucher-casefile-nub">
        <span className="zivo-voucher-casefile-sum">{benefit}</span>
        <span className="zivo-voucher-casefile-away">
          {t(
            coupon.type === "PERCENTAGE"
              ? "persona.voucherMinusRatio"
              : "persona.voucherMinusSum",
          )}
        </span>
      </div>
      <div className="zivo-voucher-casefile-core">
        <div className="zivo-voucher-casefile-headline">
          <h3 className="zivo-voucher-casefile-titletext">{name}</h3>
          {coupon.audience === "FIRST_ORDER" ? (
            <span className="zivo-voucher-casefile-chipmark">
              {t("persona.voucherLeadPurchase")}
            </span>
          ) : null}
        </div>
        {description ? (
          <p className="zivo-voucher-casefile-blurb">{description}</p>
        ) : null}
        <div className="zivo-voucher-casefile-token-rank">
          <span className="zivo-voucher-casefile-token">{coupon.code}</span>
          <Tooltip
            title={
              copied
                ? t("persona.voucherDuplicated")
                : t("persona.duplicateVoucherToken")
            }
          >
            <IconButton
              size="small"
              className="zivo-voucher-casefile-text"
              onClick={() => onCopy(coupon.code)}
              aria-label={t("persona.duplicateVoucherToken")}
            >
              <ContentCopyIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
        </div>
        {meta.length > 0 ? (
          <p className="zivo-voucher-casefile-asideinfo">{meta.join(" · ")}</p>
        ) : null}
      </div>
    </article>
  );
}

function CouponSection({
  title,
  hint,
  empty,
  coupons,
  copiedCode,
  onCopy,
}: {
  title: string;
  hint: string;
  empty: string;
  coupons: ListedCoupon[];
  copiedCode: string | null;
  onCopy: (code: string) => void;
}) {
  return (
    <section className="zivo-voucher-bandsec">
      <div className="zivo-voucher-bandsec-crest">
        <h3 className="zivo-voucher-bandsec-headingtext">{title}</h3>
        <p className="zivo-voucher-bandsec-cue">{hint}</p>
      </div>
      {coupons.length === 0 ? (
        <p className="zivo-voucher-vacant">{empty}</p>
      ) : (
        <div className="zivo-voucher-roster">
          {coupons.map((coupon) => (
            <CouponCard
              key={coupon.id || coupon.code}
              coupon={coupon}
              copied={copiedCode === coupon.code}
              onCopy={onCopy}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function CouponManagement() {
  const t = useTranslations("frontend");
  const [lists, setLists] = useState<MyCouponLists | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMyCoupons()
      .then((next) => {
        if (!cancelled) setLists(next);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((current) => (current === code ? null : current));
      }, 2000);
    } catch (error) {
      console.error("Copy failed:", error);
    }
  };

  return (
    <div className="zivo-persona-matter zivo-voucher-screen">
      <Typography
        variant="h5"
        gutterBottom
        className="zivo-persona-bandsec-headingtext"
      >
        {t("persona.voucherAdminpanel")}
      </Typography>
      <Typography variant="body2" className="zivo-voucher-screen-cue">
        {t("persona.voucherAdminpanelCue")}
      </Typography>

      {loading ? <ListPanelSkeleton count={3} /> : null}
      {!loading && failed ? (
        <p className="zivo-voucher-vacant">{t("persona.voucherFetchMissed")}</p>
      ) : null}
      {!loading && lists ? (
        <>
          {lists.personal.length > 0 ? (
            <CouponSection
              title={t("persona.voucherPrivate")}
              hint={t("persona.voucherPrivateCue")}
              empty={t("persona.voucherVacantPrivate")}
              coupons={lists.personal}
              copiedCode={copiedCode}
              onCopy={handleCopy}
            />
          ) : null}
          <CouponSection
            title={t("persona.voucherCommunal")}
            hint={t("persona.voucherCommunalCue")}
            empty={t("persona.voucherVacantCommunal")}
            coupons={lists.shared}
            copiedCode={copiedCode}
            onCopy={handleCopy}
          />
        </>
      ) : null}
    </div>
  );
}
