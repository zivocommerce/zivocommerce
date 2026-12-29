"use client";

import Image from "next/image";
import { Link } from "@/i18n/routing";
import type { ProductTagDisplay } from "@/utils/productHelper";

interface ProductInfoProps {
  name: string;
  brand?: { name: string; logo?: string };
  categories?: Array<{ name: string; slug: string }>;
  tags: ProductTagDisplay[];
  description?: string;
  titleAs?: "h1" | "h2";
  titleId?: string;
}

export default function ProductInfo({
  name,
  brand,
  categories = [],
  tags,
  description,
  titleAs = "h1",
  titleId,
}: ProductInfoProps) {
  const TitleTag = titleAs;
  return (
    <>
      <TitleTag className="zivo-shelf-headingtext" id={titleId}>
        {name}
      </TitleTag>

      <div className="zivo-shelf-asideinfo">
        {brand && (
          <div className="zivo-shelf-maker">
            {brand.logo && (
              <Image
                src={brand.logo}
                alt={brand.name}
                className="zivo-maker-markimg"
                width={0}
                height={0}
                sizes="64px"
                style={{ width: "3rem", height: "1.5rem" }}
              />
            )}
            <span className="zivo-maker-titletext">{brand.name}</span>
          </div>
        )}

        {categories.length > 0 && (
          <span className="zivo-group-entryitem">{categories[0].name}</span>
        )}
      </div>

      {tags.length > 0 && (
        <div className="zivo-shelf-labeltags">
          {tags.map((tag, index) => {
            const className = "zivo-shelf-labeltag";
            const style = { backgroundColor: tag.color || "#e0e0e0" };
            if (tag.slug) {
              return (
                <Link
                  key={tag.slug}
                  href={`/tags/${tag.slug}`}
                  className={className}
                  style={style}
                >
                  {tag.name}
                </Link>
              );
            }
            return (
              <span
                key={`${tag.name}-${index}`}
                className={className}
                style={style}
              >
                {tag.name}
              </span>
            );
          })}
        </div>
      )}

      {description && <p className="zivo-shelf-blurb">{description}</p>}
    </>
  );
}
