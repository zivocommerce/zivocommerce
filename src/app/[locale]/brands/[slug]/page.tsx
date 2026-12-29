import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getBrandBySlug, getProductsByBrand } from "@/lib/data/brands";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import CatalogIntro from "@/components/common/CatalogIntro";
import ProductListClient from "@/app/[locale]/products/ProductListClient";
import PageHero from "@/components/common/PageHero";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const brand = await getBrandBySlug(params.slug, params.locale);
  if (!brand) notFound();
  return await entityMetadata(params.locale, `brands/${params.slug}`, {
    title: brand.seoTitle || brand.name,
    description: brand.seoDescription || brand.description,
  });
}

export default async function BrandDetailPage(props: Props) {
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });

  const brand = await getBrandBySlug(slug, locale);

  if (!brand) notFound();

  const productList = await getProductsByBrand(brand.slug, locale);

  return (
    <div className="zivo-maker-specsheet-screen">
      <PageHero title={brand.name} />
      <div className="zivo-maker-specsheet-holder">
        <Breadcrumb
          locale={locale}
          items={[
            { label: t("makers.heading"), path: "/brands" },
            { label: brand.name },
          ]}
        />
        <CatalogIntro
          title={brand.name}
          imageSrc={brand.logo}
          imageAlt={brand.name}
          description={brand.description}
          imageFit="contain"
        >
          {brand.website ? (
            <a
              href={brand.website}
              target="_blank"
              rel="noopener noreferrer"
              className="zivo-atlas-leadin-anchor"
            >
              {t("maker.openupHomepageurl")}
            </a>
          ) : null}
        </CatalogIntro>

        <ProductListClient
          products={productList}
          emptyMessage={t("maker.noneShelfitems")}
        />
      </div>
    </div>
  );
}
