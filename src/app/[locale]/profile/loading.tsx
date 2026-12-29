import ProfilePageSkeleton from "@/components/user/skeleton/ProfilePageSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-persona-screen"
      containerClass="zivo-persona-insidepart"
    >
      <ProfilePageSkeleton />
    </CatalogPageFallback>
  );
}
