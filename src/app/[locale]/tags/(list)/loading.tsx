import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";

export default function Loading() {
  return (
    <CatalogPageFallback
      pageClass="zivo-labeltag-roster-screen"
      containerClass="zivo-labeltag-roster-holder"
    >
      <div className="zivo-labeltags-mesh">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="zivo-labeltag-tile zivo-bones" />
        ))}
      </div>
    </CatalogPageFallback>
  );
}
