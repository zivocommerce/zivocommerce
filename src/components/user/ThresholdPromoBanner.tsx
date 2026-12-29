import { Link } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { getActivePromotions } from "@/lib/data/promotions";
import {
  formatThresholdOffLabel,
  isSiteWideThreshold,
  pickFeaturedThresholdPromotion,
} from "@/lib/pricing/formatPromoLabel";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { formatMoney } from "@/utils/money";
import { getStoreCommerce } from "@/lib/commerce/fetchStoreCommerce";
import PromoEndCountdown from "@/components/user/product/PromoEndCountdown";
import {
  getPromoEndCountdownParts,
  toCoarsePromoCountdown,
} from "@/lib/format/promoEndCountdown";

type ThresholdPromoBannerProps = {
  locale: string;
};

export default async function ThresholdPromoBanner({
  locale,
}: ThresholdPromoBannerProps) {
  const [promotions, storeCommerce] = await Promise.all([
    getActivePromotions(),
    getStoreCommerce(),
  ]);
  const featured = pickFeaturedThresholdPromotion(promotions);
  if (!featured || !(featured.minOrderAmount && featured.minOrderAmount > 0)) {
    return null;
  }

  const t = await getTranslations({ locale, namespace: "frontend" });
  const lang = localeToLang(locale);
  const formatPrice = (amount: number) =>
    formatMoney(amount, storeCommerce.currency, locale);
  const name =
    resolveLocalizedText(featured.name, lang) ||
    t("start.spendgateDealStdTitletext");
  const min = formatPrice(featured.minOrderAmount);
  const off = formatThresholdOffLabel(featured, formatPrice);
  const siteWide = isSiteWideThreshold(featured);
  const rule = siteWide
    ? t("start.spendgateDealStorefrontsiteBroad", { min, off })
    : t("start.spendgateDealLimited", { min, off });

  return (
    <section
      className="zivo-cutoff-deal-pennant"
      aria-label={t("start.spendgateDealSpoken")}
    >
      <div className="zivo-cutoff-deal-pennant-insidepart">
        <div className="zivo-cutoff-deal-pennant-text">
          <span className="zivo-cutoff-deal-pennant-labeltag">
            {t("start.spendgateDealLabelmark")}
          </span>
          <p className="zivo-cutoff-deal-pennant-stroke">
            <span className="zivo-cutoff-deal-pennant-titletext">{name}</span>
            <span
              className="zivo-cutoff-deal-pennant-gapmark"
              aria-hidden="true"
            >
              ·
            </span>
            <span className="zivo-cutoff-deal-pennant-edict">{rule}</span>
            {featured.endDate && (
              <>
                <span
                  className="zivo-cutoff-deal-pennant-gapmark"
                  aria-hidden="true"
                >
                  ·
                </span>
                <PromoEndCountdown
                  endsAt={featured.endDate}
                  initial={toCoarsePromoCountdown(
                    getPromoEndCountdownParts(featured.endDate),
                  )}
                  variant="inline"
                  className="zivo-cutoff-deal-pennant-finishes"
                />
              </>
            )}
          </p>
        </div>
        <Link href={`/products`} className="zivo-cutoff-deal-pennant-nudge">
          {t("start.spendgateDealNudge")}
        </Link>
      </div>
    </section>
  );
}
