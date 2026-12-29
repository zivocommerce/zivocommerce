import ProductSkeleton from "@/components/user/skeleton/ProductSkeleton";
import BlogSkeleton from "@/components/user/skeleton/BlogSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-find-screen"
      containerClass="zivo-find-holder"
    >
      <ProductSkeleton columns={4} count={4} />
      <BlogSkeleton count={3} />
    </CatalogPageFallback>
  );
}
