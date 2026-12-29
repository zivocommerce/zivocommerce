interface WishlistSkeletonProps {
  count?: number;
}

export default function WishlistSkeleton({ count = 3 }: WishlistSkeletonProps) {
  return (
    <div className="zivo-savelist-entries">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-savelist-entryitem zivo-bones">
          <div className="zivo-bones-photo" />
          <div className="zivo-bones-facts">
            <div className="zivo-bones-titletext" />
            <div className="zivo-bones-inventory" />
            <div className="zivo-bones-remark" />
          </div>
          <div className="zivo-bones-cost" />
          <div className="zivo-bones-ctl" />
        </div>
      ))}
    </div>
  );
}
