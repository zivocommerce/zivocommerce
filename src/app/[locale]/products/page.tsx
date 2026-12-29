import { getTranslations } from "next-intl/server";
import { getAllProducts } from "@/lib/data/products";
import ProductListClient from "./ProductListClient";
import PageHero from "@/components/common/PageHero";

type Props = { params: Promise<{ locale: string }> };

import { seoMetadata } from "@/lib/seo";

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return await seoMetadata(params.locale, "products");
}

export default async function ProductsPage(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const products = await getAllProducts(locale);

  return (
    <div className="zivo-shelves-screen">
      <PageHero title={t("shelfitem.heading")} />
      <div className="zivo-shelves-holder">
        <ProductListClient products={products} />
      </div>
    </div>
  );
}
