import { getTranslations } from "next-intl/server";
import { getAllBrands } from "@/lib/data/brands";
import BrandCard from "@/components/user/BrandCard";

type Props = { params: Promise<{ locale: string }> };

import { seoMetadata } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import "@/styles/frontend/default/zivo/pages/user/brands/BrandList.css";

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return await seoMetadata(params.locale, "makers");
}

export default async function BrandsPage(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const brands = await getAllBrands(locale);

  return (
    <div className="zivo-maker-roster-screen">
      <PageHero title={t("makers.heading")} />
      <div className="zivo-maker-roster-holder">
        {brands.length === 0 ? (
          <div className="zivo-maker-vacant">{t("makers.vacant")}</div>
        ) : (
          <div className="zivo-makers-mesh">
            {brands.map((brand) => (
              <BrandCard
                key={brand.slug}
                name={brand.name}
                slug={brand.slug}
                logo={brand.logo}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
