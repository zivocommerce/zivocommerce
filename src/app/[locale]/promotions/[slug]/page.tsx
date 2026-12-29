import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import Button from "@mui/material/Button";
import { localizedPath } from "@/i18n/localizedPath";
import {
  endedPromotionLink,
  getStorefrontPromotion,
} from "@/lib/data/storefrontPromotions";
import { getActivePromotions } from "@/lib/data/promotions";
import { getGen3CatalogProductsBySlugs } from "@/lib/catalog/gen3Catalog.server";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import PageHero from "@/components/common/PageHero";
import ProductListClient from "../../products/ProductListClient";
import Countdown from "./Countdown";
import "@/styles/frontend/default/zivo/pages/user/tags/TagDetail.css";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function details({ params }: Props) {
  const { locale, slug } = await params;
  const offer = await getStorefrontPromotion(slug);
  if (!offer) notFound();
  const language = localeToLang(locale);
  const title = resolveLocalizedText(offer.name, language) || slug;
  return { locale, language, title, offer };
}

export async function generateMetadata(props: Props) {
  const { locale, title, offer } = await details(props);
  return entityMetadata(locale, "promotions/" + offer.slug, {
    title,
    robots: { index: offer.product_slugs.length > 0 },
  });
}

export default async function PromotionPage(props: Props) {
  const { locale, language, title, offer } = await details(props);
  const t = await getTranslations({ locale, namespace: "frontend.offerPage" });
  const now = Date.now();
  const scheduled = Date.parse(offer.start_date) > now;
  const ended = Date.parse(offer.end_date) < now;
  const nextLink = ended ? await endedPromotionLink() : null;
  const permanent = offer.end_date.startsWith("9999-");
  const [rows, promotions] =
    !ended && !scheduled && offer.product_slugs.length
      ? await Promise.all([
          getGen3CatalogProductsBySlugs(offer.product_slugs),
          getActivePromotions(),
        ])
      : [[], []];
  const products = rows.map((row) =>
    displayCatalogCard(row, language, promotions),
  );
  const format = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return (
    <div className="zivo-labeltag-specsheet-screen">
      <PageHero title={title} />
      <div className="zivo-labeltag-specsheet-holder">
        <Breadcrumb locale={locale} items={[{ label: title }]} />
        {(nextLink || scheduled || !permanent) && (
          <div className="zivo-offer-status">
            {nextLink ? (
              <div className="zivo-labeltag-specsheet-blurb">
                <h2 className="zivo-bandsec-headingtext">{t("ended")}</h2>
                <Button
                  variant="contained"
                  href={localizedPath(locale, nextLink.path)}
                >
                  {t(nextLink.label)}
                </Button>
              </div>
            ) : (
              <>
                <h2 className="zivo-bandsec-headingtext">
                  {scheduled ? t("starts") : t("ends")}{" "}
                  <Countdown
                    key={scheduled ? "start" : "end"}
                    target={scheduled ? offer.start_date : offer.end_date}
                  />
                </h2>
                <p className="zivo-labeltag-specsheet-blurb">
                  {format.format(new Date(offer.start_date))}
                  {!permanent &&
                    " – " + format.format(new Date(offer.end_date))}{" "}
                  UTC
                </p>
              </>
            )}
          </div>
        )}
        {!scheduled && !ended && (
          <ProductListClient products={products} emptyMessage={t("empty")} />
        )}
      </div>
    </div>
  );
}
