import Image from "next/image";
import type { ReactNode } from "react";
import { splitCatalogParagraphs } from "@/lib/catalog/intro";

export default function CatalogIntro({
  title,
  imageSrc,
  imageAlt,
  description,
  imageFit = "cover",
  children,
}: {
  title: string;
  imageSrc?: string | null;
  imageAlt: string;
  description?: string | null;
  imageFit?: "cover" | "contain";
  children?: ReactNode;
}) {
  const paragraphs = description ? splitCatalogParagraphs(description) : [];
  if (!imageSrc && !title && paragraphs.length === 0 && !children) return null;

  return (
    <div className="zivo-atlas-leadin">
      {imageSrc ? (
        <div
          className={
            imageFit === "contain"
              ? "zivo-atlas-leadin-lid zivo-atlas-leadin-lid--hold"
              : "zivo-atlas-leadin-lid"
          }
        >
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            sizes="(max-width: 768px) 160px, 240px"
            style={{
              objectFit: imageFit,
            }}
          />
        </div>
      ) : null}
      <div className="zivo-atlas-leadin-core">
        {title ? (
          <h2 className="zivo-atlas-leadin-headingtext">{title}</h2>
        ) : null}
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="zivo-atlas-leadin-blurb">
            {paragraph}
          </p>
        ))}
        {children}
      </div>
    </div>
  );
}
