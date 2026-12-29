"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { getCdnImageUrl } from "../../utils/cdn";

interface BrandCardProps {
  name: string;
  slug: string;
  logo?: string | null;
}

export default function BrandCard({ name, slug, logo }: BrandCardProps) {
  const [imgError, setImgError] = useState(false);
  const showLogo = logo && !imgError;

  return (
    <Link href={`/brands/${slug}`} className="zivo-maker-tile">
      <div className="zivo-maker-tile-markimg">
        {showLogo ? (
          <Image
            className="zivo-maker-markimg"
            src={getCdnImageUrl(logo, name)}
            alt=""
            fill
            sizes="(max-width: 767px) 50vw, (max-width: 1200px) 25vw, 180px"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="zivo-maker-markimg-ghosttext">{name.charAt(0)}</div>
        )}
      </div>
      <span className="zivo-maker-titletext">{name}</span>
    </Link>
  );
}
