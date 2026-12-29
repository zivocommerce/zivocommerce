import type { ReactNode } from "react";
import PageHeroSkeleton from "./PageHeroSkeleton";

export default function CatalogPageFallback({
  pageClass,
  containerClass,
  children,
}: {
  pageClass: string;
  containerClass: string;
  children: ReactNode;
}) {
  return (
    <div className={pageClass}>
      <PageHeroSkeleton />
      <div className={containerClass}>{children}</div>
    </div>
  );
}
