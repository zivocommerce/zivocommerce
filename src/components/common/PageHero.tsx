"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePageChrome } from "@/components/PageChromeProvider";
import { bannerTextTone } from "@/lib/banners/bannerSurface";

type PageHeroProps = {
  title: ReactNode;
};

export default function PageHero({ title }: PageHeroProps) {
  const { pageHero } = usePageChrome();
  const imageUrl = pageHero?.imageUrl;
  const backgroundColor = pageHero?.backgroundColor;
  const hasSurface = Boolean(imageUrl || backgroundColor);
  const tone = bannerTextTone(backgroundColor, Boolean(imageUrl));
  const style: CSSProperties | undefined = hasSurface
    ? {
        ...(backgroundColor ? { backgroundColor } : {}),
        ...(imageUrl ? { backgroundImage: `url("${imageUrl}")` } : {}),
      }
    : undefined;

  return (
    <header
      className={`zivo-screen-masthead${hasSurface ? "" : " zivo-screen-masthead--vacant"}${
        imageUrl ? " zivo-screen-masthead--with-photo" : ""
      } zivo-screen-masthead--mood-${tone === "light" ? "pale" : "night"}`}
      style={style}
    >
      <div className="zivo-screen-masthead-matter">
        <h1 className="zivo-screen-masthead-headingtext">{title}</h1>
        {pageHero?.description ? (
          <p className="zivo-screen-masthead-motto">{pageHero.description}</p>
        ) : null}
      </div>
    </header>
  );
}
