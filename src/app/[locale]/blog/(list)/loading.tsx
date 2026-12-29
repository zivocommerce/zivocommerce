import BlogSkeleton from "@/components/user/skeleton/BlogSkeleton";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-notes-roster-screen"
      containerClass="zivo-notes-roster-holder"
    >
      <BlogSkeleton count={6} />
    </CatalogPageFallback>
  );
}
