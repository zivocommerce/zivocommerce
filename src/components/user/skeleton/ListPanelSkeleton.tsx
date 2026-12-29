export default function ListPanelSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="zivo-roster-pane-bones" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-roster-rank-bones">
          <span className="zivo-bones-chunk zivo-bones-stroke" />
          <span className="zivo-bones-chunk zivo-bones-stroke" />
        </div>
      ))}
    </div>
  );
}
