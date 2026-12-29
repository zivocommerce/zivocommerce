import BrandCard from "./BrandCard";
import BrandSkeleton from "./skeleton/BrandSkeleton";

interface BrandGridProps {
  brands: Array<{
    name: string;
    slug: string;
    logo?: string | null;
  }>;
  emptyMessage?: string;
  isLoading?: boolean;
}

export default function BrandGrid({
  brands,
  emptyMessage = "No brands available",
  isLoading = false,
}: BrandGridProps) {
  if (isLoading) {
    return <BrandSkeleton count={12} />;
  }

  if (brands.length === 0) {
    return <div className="zivo-maker-roster-vacant">{emptyMessage}</div>;
  }

  return (
    <div className="zivo-makers-mesh">
      {brands.map((brand) => (
        <BrandCard
          key={brand.slug}
          name={brand.name}
          slug={brand.slug}
          logo={brand.logo}
        />
      ))}
    </div>
  );
}
