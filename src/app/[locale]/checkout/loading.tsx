import CheckoutPageSkeleton from "@/components/user/skeleton/CheckoutPageSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-settle-screen"
      containerClass="zivo-settle-holder"
    >
      <CheckoutPageSkeleton />
    </CatalogPageFallback>
  );
}
