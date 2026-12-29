export default function OrderListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="zivo-purchase-roster-bones" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-purchase-tile-bones">
          <span className="zivo-bones-chunk zivo-bones-stroke" />
          <span className="zivo-bones-chunk zivo-bones-stroke" />
          <span className="zivo-bones-chunk zivo-bones-stroke" />
        </div>
      ))}
    </div>
  );
}
