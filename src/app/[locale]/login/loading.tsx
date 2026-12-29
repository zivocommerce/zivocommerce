import LoginFormSkeleton from "@/components/user/skeleton/LoginFormSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-signin-screen"
      containerClass="zivo-signin-holder"
    >
      <LoginFormSkeleton />
    </CatalogPageFallback>
  );
}
