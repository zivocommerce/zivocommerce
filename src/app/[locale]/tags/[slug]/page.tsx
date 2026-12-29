import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getProductsByTag, getTagBySlug } from "@/lib/data/tags";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import CatalogIntro from "@/components/common/CatalogIntro";
import ProductListClient from "@/app/[locale]/products/ProductListClient";
import PageHero from "@/components/common/PageHero";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const tag = await getTagBySlug(params.slug, params.locale);
  if (!tag) notFound();
  return await entityMetadata(params.locale, `tags/${params.slug}`, {
    title: tag.seoTitle || tag.name,
    description: tag.seoDescription || tag.description,
  });
}

export default async function TagDetailPage(props: Props) {
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });

  const tag = await getTagBySlug(slug, locale);
  if (!tag) notFound();

  const products = await getProductsByTag(tag.slug, locale);

  return (
    <div className="zivo-labeltag-specsheet-screen">
      <PageHero title={tag.name} />
      <div className="zivo-labeltag-specsheet-holder">
        <Breadcrumb
          locale={locale}
          items={[
            { label: t("labelmarks.heading"), path: "/tags" },
            { label: tag.name },
          ]}
        />
        {tag.description ? (
          <CatalogIntro
            title={tag.name}
            imageAlt={tag.name}
            description={tag.description}
          />
        ) : null}
        <ProductListClient
          products={products}
          emptyMessage={`${t("labelmark.noneShelfitems")} - ${tag.name}`}
        />
      </div>
    </div>
  );
}
