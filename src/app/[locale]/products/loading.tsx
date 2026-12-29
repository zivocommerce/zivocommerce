import ProductSkeleton from "@/components/user/skeleton/ProductSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-shelves-screen"
      containerClass="zivo-shelves-holder"
    >
      <ProductSkeleton columns={4} count={8} />
    </CatalogPageFallback>
  );
}
