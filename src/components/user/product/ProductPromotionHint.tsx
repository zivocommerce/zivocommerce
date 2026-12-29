"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import type { AppliedPromotionSnapshot } from "@/lib/pricing/resolveEffectivePrice";
import { formatMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import PromoEndCountdown from "@/components/user/product/PromoEndCountdown";

type ProductPromotionHintProps = {
  promotion: AppliedPromotionSnapshot;
  locale: string;
};

export default function ProductPromotionHint({
  promotion,
  locale,
}: ProductPromotionHintProps) {
  const t = useTranslations("frontend");
  const router = useRouter();
  const { currency } = useStoreCommerce();
  const lang = localeToLang(locale);
  const name =
    resolveLocalizedText(promotion.name, lang) ||
    t("shelfitem.dealStdTitletext");
  const isPercent = promotion.discountType === "PERCENTAGE";
  const ruleLabel = isPercent
    ? t("shelfitem.dealRatioMinus", { value: promotion.discountValue })
    : promotion.discountType === "FIXED_PRICE"
      ? formatMoney(promotion.discountValue, currency, locale)
      : t("shelfitem.dealFlatMinus", {
          value: formatMoney(promotion.discountValue, currency, locale),
        });

  const handleExpired = useCallback(() => {
    router.refresh();
  }, [router]);

  return (
    <aside
      className="zivo-shelf-deal-cue"
      aria-label={t("shelfitem.dealCueSpoken")}
    >
      <span className="zivo-shelf-deal-cue-chipmark">
        <LocalOfferOutlinedIcon fontSize="inherit" />
        {ruleLabel}
      </span>
      <div className="zivo-shelf-deal-cue-core">
        <p className="zivo-shelf-deal-cue-titletext">{name}</p>
        {promotion.endDate && (
          <PromoEndCountdown
            endsAt={promotion.endDate}
            variant="block"
            onExpired={handleExpired}
          />
        )}
      </div>
    </aside>
  );
}
