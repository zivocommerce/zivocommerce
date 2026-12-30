import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getProductBySlug } from "@/lib/data/product";
import { getRelatedProducts } from "@/lib/data/relatedProducts";
import RelatedProductSection from "@/components/user/product/RelatedProductSection";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import ProductSpecifications from "@/components/user/product/ProductSpecifications";
import ProductInfo from "@/components/user/product/ProductInfo";
import ProductDetailClient from "./ProductDetailClient";
import { sanitizeRichText } from "@/lib/richText/policy";
import "@/styles/rich-text.css";
import "@/styles/frontend/default/zivo/pages/user/products/ProductDetail.css";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const product = await getProductBySlug(params.slug, params.locale);
  if (!product) notFound();
  const title = product.seoTitle || product.name;
  const description = product.seoDescription || product.description;
  return await entityMetadata(params.locale, `product/${params.slug}`, {
    title,
    description,
    openGraph: {
      title,
      description,
      images: product.images[0] ? [{ url: product.images[0] }] : [],
    },
  });
}

export default async function ProductDetailPage(props: Props) {
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });

  const product = await getProductBySlug(slug, locale);
  if (!product) notFound();

  const relatedProducts = await getRelatedProducts({
    locale,
    excludeSlug: product.slug,
    categorySlug: product.categories[0]?.slug,
    brandSlug: product.brandSlug,
    tagSlugs: product.tags.map((tag) => tag.slug),
  });

  const breadcrumbItems = [
    { label: t("mast.shelfitems"), path: "/products" },
    ...(product.categories.length > 0
      ? [
          {
            label: product.categories[0].name,
            path: `/category/${product.categories[0].slug}`,
          },
        ]
      : []),
    { label: product.name },
  ];

  return (
    <div className="zivo-shelf-specsheet-screen">
      <div className="zivo-shelf-specsheet-holder">
        <Breadcrumb locale={locale} items={breadcrumbItems} />

        {/* SSR: product name, description, brand, and category visible to crawlers */}
        <div className="zivo-shelf-specsheet-matter">
          <ProductDetailClient product={product} locale={locale}>
            <ProductInfo
              name={product.name}
              brand={product.brand}
              categories={product.categories}
              tags={product.tags}
              description={product.description}
            />
          </ProductDetailClient>
        </div>

        {product.specifications && (
          <ProductSpecifications
            specifications={product.specifications}
            title={t("shelfitem.attrs")}
          />
        )}

        {product.detailContent && (
          <div className="zivo-shelf-specsheet-bandsec">
            <h2>{t("shelfitem.blurb")}</h2>
            <div
              className="zivo-shelf-specsheet-markup"
              dangerouslySetInnerHTML={{
                __html: sanitizeRichText(product.detailContent),
              }}
            />
          </div>
        )}

        <RelatedProductSection
          title={t("shelfitem.akinHeading")}
          products={relatedProducts}
        />
      </div>
    </div>
  );
}
