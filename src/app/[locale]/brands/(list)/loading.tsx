import BrandSkeleton from "@/components/user/skeleton/BrandSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-maker-roster-screen"
      containerClass="zivo-maker-roster-holder"
    >
      <BrandSkeleton count={12} />
    </CatalogPageFallback>
  );
}
