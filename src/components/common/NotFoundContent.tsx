"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";
import "@/styles/frontend/default/zivo/pages/user/NotFound.css";

const REDIRECT_SECONDS = 5;

export type NotFoundContentProps = {
  title: string;
  message: string;
  backHome: string;
  homeHref: string;
};

export default function NotFoundContent({
  title,
  message,
  backHome,
  homeHref,
}: NotFoundContentProps) {
  const t = useTranslations("frontend");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings, locale);
  const logoSrc = resolveSiteAssetUrl(
    siteSettings.logoUrl,
    siteName,
    siteSettings.cacheVersion,
  );
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    if (seconds <= 0) {
      router.replace(homeHref);
      return;
    }

    const timer = window.setTimeout(
      () => setSeconds((current) => current - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [seconds, router, homeHref]);

  const countdownMessage = t("missing.rerouteTimeremain", { seconds });

  return (
    <div className="zivo-non-hit-screen">
      <div className="zivo-non-hit-holder">
        <div className="zivo-non-hit-matter">
          <NextLink href={homeHref} className="zivo-non-hit-markimg-anchor">
            {logoSrc ? (
              <Image
                src={logoSrc}
                alt={siteName}
                width={0}
                height={0}
                sizes="180px"
                className="zivo-non-hit-markimg"
                style={{ width: "auto", height: "auto" }}
                priority
              />
            ) : (
              <span className="zivo-shop-titletext-markimg">{siteName}</span>
            )}
          </NextLink>

          <p className="zivo-non-hit-token" aria-hidden="true">
            404
          </p>
          <h1 className="zivo-non-hit-subhead">{title}</h1>
          <p className="zivo-non-hit-note">{message}</p>

          <p className="zivo-non-hit-timeremain" aria-live="polite">
            {countdownMessage}
          </p>

          <NextLink href={homeHref} className="zivo-non-hit-anchor">
            {backHome}
          </NextLink>
        </div>
      </div>
    </div>
  );
}
