import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function BlogDetailSkeleton() {
  return (
    <CatalogPageFallback
      pageClass="zivo-notes-specsheet-screen"
      containerClass="zivo-notes-specsheet-holder"
    >
      <div
        className="zivo-trail zivo-notes-specsheet-bones-speck"
        aria-hidden
      />
      <div className="zivo-notes-specsheet-lid" aria-hidden>
        <span className="zivo-bones-chunk zivo-notes-specsheet-bones-pack" />
      </div>
      <header className="zivo-notes-specsheet-crest" aria-hidden>
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-headingtext" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-asideinfo" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-snippet" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-snippet zivo-notes-specsheet-bones-snippet-brief" />
      </header>
      <div className="zivo-notes-specsheet-passon" aria-hidden>
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-passon" />
      </div>
      <div className="zivo-notes-specsheet-matter" aria-hidden>
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-core" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-core" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-core zivo-notes-specsheet-bones-core-middle" />
        <span className="zivo-bones-chunk zivo-notes-specsheet-bones-pic" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-core" />
        <span className="zivo-bones-chunk zivo-bones-stroke zivo-notes-specsheet-bones-core zivo-notes-specsheet-bones-core-brief" />
      </div>
    </CatalogPageFallback>
  );
}
