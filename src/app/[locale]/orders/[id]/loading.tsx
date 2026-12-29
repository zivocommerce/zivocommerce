import OrderDetailSkeleton from "@/components/user/skeleton/OrderDetailSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-purchase-specsheet-screen"
      containerClass="zivo-purchase-specsheet-holder"
    >
      <OrderDetailSkeleton />
    </CatalogPageFallback>
  );
}
