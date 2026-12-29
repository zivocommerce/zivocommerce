import { notFound } from "next/navigation";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import {
  getCategoryBySlug,
  getCategoryChildren,
  getProductsByCategory,
} from "@/lib/data/categories";
import { Link } from "@/i18n/routing";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import CatalogIntro from "@/components/common/CatalogIntro";
import ProductListClient from "@/app/[locale]/products/ProductListClient";
import PageHero from "@/components/common/PageHero";
import "@/styles/frontend/default/zivo/pages/user/categories/Category.css";
import { firstCatalogParagraph } from "@/lib/catalog/intro";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const cat = await getCategoryBySlug(params.slug, params.locale);
  if (!cat) notFound();
  return await entityMetadata(params.locale, `category/${params.slug}`, {
    title: cat.seoTitle || cat.name,
    description: cat.seoDescription || cat.description,
  });
}

export default async function CategoryPage(props: Props) {
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });

  const category = await getCategoryBySlug(slug, locale);

  if (!category) notFound();

  const [productList, children] = await Promise.all([
    getProductsByCategory(category.slug, locale),
    getCategoryChildren(category.slug, locale),
  ]);

  return (
    <div className="zivo-group-specsheet-screen">
      <PageHero title={category.name} />
      <div className="zivo-group-specsheet-holder">
        <Breadcrumb
          locale={locale}
          items={[
            { label: t("groups.heading"), path: "/categories" },
            { label: category.name },
          ]}
        />
        <CatalogIntro
          title={category.name}
          imageSrc={category.image}
          imageAlt={category.name}
          description={category.description}
        />
        {children.length > 0 ? (
          <div className="zivo-subgroups-bandsec">
            <h2>{t("groups.subgroups")}</h2>
            <div className="zivo-groups-mesh">
              {children.map((child) => (
                <Link
                  key={child.slug}
                  href={`/category/${child.slug}`}
                  className="zivo-group-tile"
                >
                  <div className="zivo-group-photo">
                    <Image
                      src={child.image}
                      alt={child.name}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                  </div>
                  <div className="zivo-group-titletext">{child.name}</div>
                  {child.description ? (
                    <div className="zivo-group-blurb">
                      {firstCatalogParagraph(child.description)}
                    </div>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        <ProductListClient products={productList} />
      </div>
    </div>
  );
}
