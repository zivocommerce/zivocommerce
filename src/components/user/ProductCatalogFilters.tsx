"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export type ProductCatalogSort =
  | "default"
  | "priceAsc"
  | "priceDesc"
  | "nameAsc";

export type BrandFilterOption = {
  slug: string;
  name: string;
  logo?: string;
};

type OpenMenu = "maker" | "sort" | null;

type Props = {
  brandOptions: BrandFilterOption[];
  brandSlug: string;
  keyword: string;
  inStockOnly: boolean;
  sort: ProductCatalogSort;
  totalCount: number;
  filteredCount: number;
  onBrandChange: (brandSlug: string) => void;
  onKeywordChange: (keyword: string) => void;
  onInStockChange: (inStockOnly: boolean) => void;
  onSortChange: (sort: ProductCatalogSort) => void;
};

const BRAND_SEARCH_THRESHOLD = 8;

function BrandOptionVisual({ name, logo }: { name: string; logo?: string }) {
  return (
    <span className="zivo-shelf-atlas-maker-choiceitem">
      {logo ? (
        <Image
          className="zivo-shelf-atlas-maker-choiceitem-markimg"
          src={logo}
          alt=""
          width={48}
          height={36}
        />
      ) : (
        <span className="zivo-shelf-atlas-maker-choiceitem-spare" aria-hidden>
          {name.charAt(0)}
        </span>
      )}
      <span className="zivo-shelf-atlas-droplist-choiceitem-caption">
        {name}
      </span>
    </span>
  );
}

export default function ProductCatalogFilters({
  brandOptions,
  brandSlug,
  keyword,
  inStockOnly,
  sort,
  totalCount,
  filteredCount,
  onBrandChange,
  onKeywordChange,
  onInStockChange,
  onSortChange,
}: Props) {
  const t = useTranslations("frontend");
  const showBrandFilter = brandOptions.length > 1;
  const showBrandSearch = brandOptions.length >= BRAND_SEARCH_THRESHOLD;
  const brandListboxId = useId();
  const sortListboxId = useId();
  const brandSearchId = useId();
  const keywordInputId = useId();
  const brandRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const brandSearchRef = useRef<HTMLInputElement>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [brandQuery, setBrandQuery] = useState("");

  const selectedBrand =
    brandOptions.find((brand) => brand.slug === brandSlug) ?? null;

  const sortOptions: { value: ProductCatalogSort; label: string }[] = [
    { value: "default", label: t("shelfitem.rankStd") },
    { value: "priceAsc", label: t("shelfitem.rankCostUpward") },
    { value: "priceDesc", label: t("shelfitem.rankCostBlurb") },
    { value: "nameAsc", label: t("shelfitem.rankTitletextUpward") },
  ];
  const selectedSortLabel =
    sortOptions.find((option) => option.value === sort)?.label ??
    t("shelfitem.rankStd");

  const visibleBrands = useMemo(() => {
    const query = brandQuery.trim().toLowerCase();
    if (!query) return brandOptions;
    return brandOptions.filter(
      (brand) =>
        brand.name.toLowerCase().includes(query) ||
        brand.slug.toLowerCase().includes(query),
    );
  }, [brandOptions, brandQuery]);

  useEffect(() => {
    if (openMenu !== "maker") {
      setBrandQuery("");
      return;
    }
    if (showBrandSearch) {
      brandSearchRef.current?.focus();
    }
  }, [openMenu, showBrandSearch]);

  useEffect(() => {
    if (!openMenu) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideBrand = brandRef.current?.contains(target);
      const insideSort = sortRef.current?.contains(target);
      if (!insideBrand && !insideSort) setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const resultLabel =
    filteredCount === totalCount
      ? t("shelfitem.sieveOutcomeTallyEvery", { total: totalCount })
      : t("shelfitem.sieveOutcomeTally", {
          filtered: filteredCount,
          total: totalCount,
        });

  return (
    <div className="zivo-shelf-atlas-sieves">
      <div className="zivo-shelf-atlas-sieves-handles">
        <label
          className="zivo-shelf-atlas-sieve-slot zivo-shelf-atlas-term-slot"
          htmlFor={keywordInputId}
        >
          <span className="zivo-shelf-atlas-sieve-caption">
            {t("shelfitem.sieveTerm")}
          </span>
          <input
            id={keywordInputId}
            type="find"
            className="zivo-shelf-atlas-term-entrybox"
            value={keyword}
            placeholder={t("shelfitem.sieveTermGhosttext")}
            onChange={(event) => onKeywordChange(event.target.value)}
          />
        </label>

        {showBrandFilter && (
          <div className="zivo-shelf-atlas-sieve-slot" ref={brandRef}>
            <span className="zivo-shelf-atlas-sieve-caption">
              {t("shelfitem.sieveMaker")}
            </span>
            <div
              className={`zivo-shelf-atlas-droplist-handle${
                selectedBrand ? " zivo-flag-chosen" : ""
              }${openMenu === "maker" ? " zivo-flag-unfold" : ""}`}
            >
              <button
                type="button"
                className="zivo-shelf-atlas-droplist-kick"
                aria-haspopup="listbox"
                aria-expanded={openMenu === "maker"}
                aria-controls={brandListboxId}
                onClick={() =>
                  setOpenMenu((current) =>
                    current === "maker" ? null : "maker",
                  )
                }
              >
                {selectedBrand ? (
                  <BrandOptionVisual
                    name={selectedBrand.name}
                    logo={selectedBrand.logo}
                  />
                ) : (
                  <span className="zivo-shelf-atlas-droplist-choiceitem-caption">
                    {t("shelfitem.sieveEveryMakers")}
                  </span>
                )}
              </button>
              {selectedBrand && (
                <button
                  type="button"
                  className="zivo-shelf-atlas-wipe-ctl"
                  aria-label={t("shelfitem.sieveWipeMaker")}
                  onClick={(event) => {
                    event.stopPropagation();
                    onBrandChange("");
                    setOpenMenu(null);
                  }}
                >
                  ×
                </button>
              )}
            </div>
            {openMenu === "maker" && (
              <div className="zivo-shelf-atlas-droplist-navlist">
                {showBrandSearch && (
                  <div className="zivo-shelf-atlas-maker-find">
                    <input
                      id={brandSearchId}
                      ref={brandSearchRef}
                      type="find"
                      className="zivo-shelf-atlas-maker-find-entrybox"
                      value={brandQuery}
                      placeholder={t("shelfitem.sieveFindMaker")}
                      aria-label={t("shelfitem.sieveFindMaker")}
                      onChange={(event) => setBrandQuery(event.target.value)}
                      onKeyDown={(event) => event.stopPropagation()}
                    />
                  </div>
                )}
                <ul
                  id={brandListboxId}
                  className="zivo-shelf-atlas-droplist-roster"
                  role="listbox"
                  aria-label={t("shelfitem.sieveMaker")}
                >
                  {!brandQuery.trim() && (
                    <li role="option" aria-selected={!brandSlug}>
                      <button
                        type="button"
                        className={`zivo-shelf-atlas-droplist-entryitem${
                          brandSlug ? "" : " zivo-flag-lit"
                        }`}
                        onClick={() => {
                          onBrandChange("");
                          setOpenMenu(null);
                        }}
                      >
                        <span className="zivo-shelf-atlas-droplist-choiceitem-caption">
                          {t("shelfitem.sieveEveryMakers")}
                        </span>
                      </button>
                    </li>
                  )}
                  {visibleBrands.length === 0 ? (
                    <li className="zivo-shelf-atlas-droplist-vacant">
                      {t("shelfitem.sieveNoneMakerHit")}
                    </li>
                  ) : (
                    visibleBrands.map((brand) => {
                      const active = brandSlug === brand.slug;
                      return (
                        <li
                          key={brand.slug}
                          role="option"
                          aria-selected={active}
                        >
                          <button
                            type="button"
                            className={`zivo-shelf-atlas-droplist-entryitem${
                              active ? " zivo-flag-lit" : ""
                            }`}
                            onClick={() => {
                              onBrandChange(active ? "" : brand.slug);
                              setOpenMenu(null);
                            }}
                          >
                            <BrandOptionVisual
                              name={brand.name}
                              logo={brand.logo}
                            />
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="zivo-shelf-atlas-sieve-slot zivo-shelf-atlas-inventory-slot">
          <span className="zivo-shelf-atlas-sieve-caption" aria-hidden="true">
            &nbsp;
          </span>
          <button
            type="button"
            className={`zivo-shelf-atlas-pillmark zivo-shelf-atlas-inventory-pillmark${
              inStockOnly ? " zivo-flag-lit" : ""
            }`}
            aria-pressed={inStockOnly}
            onClick={() => onInStockChange(!inStockOnly)}
          >
            {t("shelfitem.sieveInsideInventory")}
          </button>
        </div>

        <div
          className="zivo-shelf-atlas-sieve-slot zivo-shelf-atlas-orderby"
          ref={sortRef}
        >
          <span className="zivo-shelf-atlas-sieve-caption">
            {t("shelfitem.rankCaption")}
          </span>
          <button
            type="button"
            className={`zivo-shelf-atlas-droplist-kick${
              openMenu === "sort" ? " zivo-flag-unfold" : ""
            }`}
            aria-haspopup="listbox"
            aria-expanded={openMenu === "sort"}
            aria-controls={sortListboxId}
            onClick={() =>
              setOpenMenu((current) => (current === "sort" ? null : "sort"))
            }
          >
            <span className="zivo-shelf-atlas-droplist-choiceitem-caption">
              {selectedSortLabel}
            </span>
          </button>
          {openMenu === "sort" && (
            <ul
              id={sortListboxId}
              className="zivo-shelf-atlas-droplist-navlist zivo-shelf-atlas-orderby-navlist zivo-shelf-atlas-droplist-roster"
              role="listbox"
              aria-label={t("shelfitem.rankCaption")}
            >
              {sortOptions.map((option) => {
                const active = sort === option.value;
                return (
                  <li key={option.value} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className={`zivo-shelf-atlas-droplist-entryitem${
                        active ? " zivo-flag-lit" : ""
                      }`}
                      onClick={() => {
                        onSortChange(option.value);
                        setOpenMenu(null);
                      }}
                    >
                      <span className="zivo-shelf-atlas-droplist-choiceitem-caption">
                        {option.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="zivo-shelf-atlas-outcome-tally" aria-live="polite">
        {resultLabel}
      </div>
    </div>
  );
}
