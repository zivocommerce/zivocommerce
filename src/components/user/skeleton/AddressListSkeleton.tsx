export default function AddressListSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="zivo-locus-roster-bones" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-locus-tile-bones">
          <span className="zivo-bones-chunk zivo-bones-stroke" />
          <span className="zivo-bones-chunk zivo-bones-stroke" />
          <span className="zivo-bones-chunk zivo-bones-stroke" />
        </div>
      ))}
    </div>
  );
}
