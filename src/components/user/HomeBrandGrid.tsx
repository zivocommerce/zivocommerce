import BrandGrid from "@/components/user/BrandGrid";
import HomeSectionEmpty from "@/components/common/HomeSectionEmpty";

interface Brand {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
}

export default function HomeBrandGrid({
  brands,
  emptyTitle,
  emptyDescription,
  emptyActionHref,
  emptyActionLabel,
}: {
  brands: Brand[];
  emptyTitle: string;
  emptyDescription: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}) {
  if (brands.length === 0) {
    return (
      <HomeSectionEmpty
        title={emptyTitle}
        description={emptyDescription}
        actionHref={emptyActionHref}
        actionLabel={emptyActionLabel}
      />
    );
  }

  return <BrandGrid brands={brands} emptyMessage="" />;
}
