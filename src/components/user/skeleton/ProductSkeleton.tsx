interface ProductSkeletonProps {
  columns?: 2 | 3 | 4 | 5;
  count?: number;
}

export default function ProductSkeleton({
  columns = 4,
  count = 8,
}: ProductSkeletonProps) {
  return (
    <div className={`zivo-shelves-mesh-v2 zivo-shelves-mesh-${columns}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-shelf-tile zivo-bones">
          <div className="zivo-bones-photo" />
          <div className="zivo-bones-matter">
            <div className="zivo-bones-headingtext" />
            <div className="zivo-bones-cost" />
          </div>
        </div>
      ))}
    </div>
  );
}
