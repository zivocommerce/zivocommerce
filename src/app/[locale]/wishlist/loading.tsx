import WishlistSkeleton from "@/components/user/skeleton/WishlistSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-savelist-screen"
      containerClass="zivo-savelist-holder"
    >
      <WishlistSkeleton count={3} />
    </CatalogPageFallback>
  );
}
