import HomeProductGrid from "@/components/user/HomeProductGrid";
import { RELATED_PRODUCT_MIN } from "@/lib/catalog/relatedProducts";
import type { ProductDisplay } from "@/utils/productHelper";

export default function RelatedProductSection({
  title,
  products,
}: {
  title: string;
  products: ProductDisplay[];
}) {
  if (products.length < RELATED_PRODUCT_MIN) return null;

  return (
    <section
      className="zivo-shelf-akin-bandsec"
      aria-labelledby="zivo-shelf-akin-headline"
    >
      <h2 id="zivo-shelf-akin-headline">{title}</h2>
      <HomeProductGrid products={products} />
    </section>
  );
}
