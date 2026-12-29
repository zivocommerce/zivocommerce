"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { usePageChrome } from "@/components/PageChromeProvider";
import { bannerTextTone } from "@/lib/banners/bannerSurface";

export default function CtaBanner() {
  const t = useTranslations("frontend");
  const { cta } = usePageChrome();

  if (!cta) {
    return (
      <div className="zivo-nudge-pennant zivo-nudge-pennant--vacant">
        <div className="zivo-nudge-pennant-vacant-pane" role="status">
          <p className="zivo-start-vacant-headingtext">
            {t("start.vacantNudgeHeading")}
          </p>
          <p className="zivo-start-vacant-blurb">
            {t("start.vacantNudgeBlurb")}
          </p>
        </div>
      </div>
    );
  }

  const hasImage = Boolean(cta.imageUrl);
  const tone = bannerTextTone(cta.backgroundColor, hasImage);
  const style: CSSProperties | undefined = cta.backgroundColor
    ? { backgroundColor: cta.backgroundColor }
    : undefined;

  const button =
    cta.buttonText && cta.href ? (
      cta.href.startsWith("http://") || cta.href.startsWith("https://") ? (
        <a href={cta.href} className="zivo-nudge-pennant-ctl">
          {cta.buttonText}
        </a>
      ) : (
        <Link href={cta.href} className="zivo-nudge-pennant-ctl">
          {cta.buttonText}
        </Link>
      )
    ) : null;

  return (
    <div
      className={`zivo-nudge-pennant${hasImage ? " zivo-nudge-pennant--with-photo" : " zivo-nudge-pennant--solid"} zivo-nudge-pennant--mood-${tone === "light" ? "pale" : "night"}`}
      style={style}
    >
      {hasImage ? (
        <Image
          src={cta.imageUrl}
          alt=""
          fill
          sizes="100vw"
          className="zivo-nudge-pennant-photo"
        />
      ) : null}
      <div className="zivo-nudge-pennant-matter">
        {cta.title ? (
          <h2 className="zivo-nudge-pennant-headingtext">{cta.title}</h2>
        ) : null}
        {cta.description ? (
          <p className="zivo-nudge-pennant-subhead">{cta.description}</p>
        ) : null}
        {button}
      </div>
    </div>
  );
}
