interface BlogSkeletonProps {
  count?: number;
}

export default function BlogSkeleton({ count = 6 }: BlogSkeletonProps) {
  return (
    <div className="zivo-notes-mesh">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="zivo-notes-mesh-entryitem zivo-bones">
          <div className="zivo-bones-photo" />
          <div className="zivo-bones-matter">
            <div className="zivo-bones-headingtext" />
            <div className="zivo-bones-snippet" />
            <div className="zivo-bones-asideinfo" />
          </div>
        </div>
      ))}
    </div>
  );
}
