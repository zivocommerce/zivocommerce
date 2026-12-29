"use client";

import Image from "next/image";
import { Link } from "@/i18n/routing";
import { useEffect, useRef } from "react";

export default function ParallaxBanner({
  imageUrl,
  title,
  subtitle,
  buttonText,
  href,
}: {
  imageUrl: string;
  title: string;
  subtitle: string;
  buttonText?: string;
  href?: string;
}) {
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const banner = bannerRef.current;
      if (!banner) return;
      const rect = banner.getBoundingClientRect();
      const scrollPercent =
        (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
      const image = banner.querySelector("img");
      if (image) {
        image.style.objectPosition = `center ${scrollPercent * 100}%`;
      }
    };
    window.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const button =
    buttonText && href ? (
      href.startsWith("http://") || href.startsWith("https://") ? (
        <a href={href} className="zivo-depthshift-ctl">
          {buttonText} →
        </a>
      ) : (
        <Link href={href} className="zivo-depthshift-ctl">
          {buttonText} →
        </Link>
      )
    ) : null;

  return (
    <div className="zivo-depthshift-pennant" ref={bannerRef}>
      <Image
        src={imageUrl}
        alt=""
        fill
        sizes="100vw"
        className="zivo-depthshift-pennant-photo"
      />
      <div className="zivo-depthshift-matter">
        {title ? (
          <h2 className="zivo-depthshift-headingtext">{title}</h2>
        ) : null}
        {subtitle ? (
          <p className="zivo-depthshift-subhead">{subtitle}</p>
        ) : null}
        {button}
      </div>
    </div>
  );
}
