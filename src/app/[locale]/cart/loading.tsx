import CartSkeleton from "@/components/user/skeleton/CartSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-bag-screen"
      containerClass="zivo-bag-holder"
    >
      <CartSkeleton />
    </CatalogPageFallback>
  );
}
