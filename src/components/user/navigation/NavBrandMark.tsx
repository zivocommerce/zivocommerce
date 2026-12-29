"use client";

import { useState } from "react";
import Image from "next/image";

export default function NavBrandMark({
  name,
  logo,
}: {
  name: string;
  logo: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const showLogo = Boolean(logo) && !failed;

  return (
    <span className="zivo-storefrontsite-guide-maker-stamp">
      {showLogo ? (
        <Image
          src={logo as string}
          alt=""
          width={112}
          height={80}
          sizes="56px"
          className="zivo-storefrontsite-guide-maker-markimg"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="zivo-storefrontsite-guide-maker-spare" aria-hidden>
          {name.charAt(0)}
        </span>
      )}
    </span>
  );
}
