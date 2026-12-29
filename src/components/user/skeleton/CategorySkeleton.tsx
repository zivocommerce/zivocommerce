interface CategorySkeletonProps {
  count?: number;
}

export default function CategorySkeleton({ count = 6 }: CategorySkeletonProps) {
  return (
    <div className="zivo-groups-mesh">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-group-tile zivo-bones">
          <div className="zivo-bones-photo" />
          <div className="zivo-bones-titletext" />
          <div className="zivo-bones-blurb" />
        </div>
      ))}
    </div>
  );
}
