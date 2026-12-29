import OrderListSkeleton from "@/components/user/skeleton/OrderListSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-purchases-screen"
      containerClass="zivo-purchases-holder"
    >
      <OrderListSkeleton />
    </CatalogPageFallback>
  );
}
