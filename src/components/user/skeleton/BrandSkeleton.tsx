interface BrandSkeletonProps {
  count?: number;
}

export default function BrandSkeleton({ count = 12 }: BrandSkeletonProps) {
  return (
    <div className="zivo-makers-mesh">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-maker-tile zivo-bones">
          <div className="zivo-bones-markimg" />
          <div className="zivo-bones-titletext" />
        </div>
      ))}
    </div>
  );
}
