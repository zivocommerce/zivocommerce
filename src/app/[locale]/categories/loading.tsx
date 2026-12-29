import CategorySkeleton from "@/components/user/skeleton/CategorySkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-group-specsheet-screen"
      containerClass="zivo-group-specsheet-holder"
    >
      <CategorySkeleton count={8} />
    </CatalogPageFallback>
  );
}
