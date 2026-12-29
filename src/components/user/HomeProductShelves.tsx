"use client";

import { useId, useRef, useState } from "react";
import { Link } from "@/i18n/routing";
import HomeProductGrid from "@/components/user/HomeProductGrid";
import type { ProductDisplay } from "@/utils/productHelper";

type ShelfTab = "featured" | "sale";

export default function HomeProductShelves({
  featured,
  sale,
  collectionTitle,
  saleTitle,
  allProductsHref,
  allProductsLabel,
  emptyTitle,
  emptyDescription,
  emptyActionHref,
  emptyActionLabel,
}: {
  featured: ProductDisplay[];
  sale: ProductDisplay[];
  collectionTitle: string;
  saleTitle: string;
  allProductsHref: string;
  allProductsLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionHref: string;
  emptyActionLabel: string;
}) {
  const uid = useId();
  const showSaleTab = sale.length > 0;
  const [tab, setTab] = useState<ShelfTab>(
    featured.length === 0 && sale.length > 0 ? "sale" : "featured",
  );
  const featuredTabRef = useRef<HTMLButtonElement>(null);
  const saleTabRef = useRef<HTMLButtonElement>(null);

  const featuredPanelId = `${uid}-featured`;
  const salePanelId = `${uid}-sale`;
  const featuredTabId = `${uid}-tab-featured`;
  const saleTabId = `${uid}-tab-sale`;

  const selectTab = (next: ShelfTab) => {
    setTab(next);
    const target = next === "featured" ? featuredTabRef : saleTabRef;
    target.current?.focus();
  };

  return (
    <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
      <div className="zivo-swift-guide-crest">
        <div className="zivo-swift-guide-crest-west">
          {showSaleTab ? (
            <div
              className="zivo-start-rack-panetabs"
              role="tablist"
              aria-label={`${collectionTitle}, ${saleTitle}`}
            >
              <button
                ref={featuredTabRef}
                id={featuredTabId}
                type="button"
                role="tab"
                className={`zivo-start-rack-panetab${tab === "featured" ? " zivo-flag-lit" : ""}`}
                aria-selected={tab === "featured"}
                aria-controls={featuredPanelId}
                tabIndex={tab === "featured" ? 0 : -1}
                onClick={() => setTab("featured")}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                    event.preventDefault();
                    selectTab("sale");
                  }
                }}
              >
                {collectionTitle}
              </button>
              <button
                ref={saleTabRef}
                id={saleTabId}
                type="button"
                role="tab"
                className={`zivo-start-rack-panetab${tab === "sale" ? " zivo-flag-lit" : ""}`}
                aria-selected={tab === "sale"}
                aria-controls={salePanelId}
                tabIndex={tab === "sale" ? 0 : -1}
                onClick={() => setTab("sale")}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                    event.preventDefault();
                    selectTab("featured");
                  }
                }}
              >
                {saleTitle}
              </button>
            </div>
          ) : (
            <h2 className="zivo-swift-guide-headline">{collectionTitle}</h2>
          )}
        </div>
        <Link href={allProductsHref} className="zivo-lookat-extra-anchor">
          {allProductsLabel}
        </Link>
      </div>
      <div
        id={featuredPanelId}
        role={showSaleTab ? "tabpanel" : undefined}
        className="zivo-start-rack-pane"
        aria-labelledby={showSaleTab ? featuredTabId : undefined}
        hidden={showSaleTab && tab !== "featured"}
      >
        <HomeProductGrid
          products={featured}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyActionHref={emptyActionHref}
          emptyActionLabel={emptyActionLabel}
        />
      </div>
      {showSaleTab ? (
        <div
          id={salePanelId}
          role="tabpanel"
          className="zivo-start-rack-pane"
          aria-labelledby={saleTabId}
          hidden={tab !== "sale"}
        >
          <HomeProductGrid products={sale} />
        </div>
      ) : null}
    </div>
  );
}
