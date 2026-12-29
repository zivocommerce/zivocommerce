"use client";

import { Link } from "@/i18n/routing";
import NextImage from "next/image";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import {
  FacebookIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/common/SocialShareIcons";
import StripeIcon from "@/components/icons/StripeIcon";
import PayPalIcon from "@/components/icons/PayPalIcon";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";
import { getReferralShareTargets } from "@/utils/referral";
import { useSiteContent } from "@/components/SiteContentProvider";

export default function SiteFooter() {
  const t = useTranslations("frontend");
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const siteSettings = useSiteSettings();
  const { footerLinks } = useSiteContent();
  const siteName = getSiteDisplayName(siteSettings, locale);
  const logoSrc = resolveSiteAssetUrl(
    siteSettings.logoWhiteUrl,
    siteName,
    siteSettings.cacheVersion,
  );

  const officialLinks = footerLinks.map((post) => ({
    path: `/post/${post.slug}`,
    label: post.title,
  }));

  const shopLinks = [
    { path: "/products", label: t("mast.shelfitems") },
    { path: "/categories", label: t("groups.heading") },
    { path: "/brands", label: t("mast.everyMakers") },
    { path: "/tags", label: t("mast.everyLabelmarks") },
    { path: "/blog", label: t("notes.heading") },
  ];

  const accountLinks = [
    { path: "/profile", label: t("base.ownMember") },
    { path: "/orders", label: t("base.ownPurchases") },
    { path: "/cart", label: t("base.ownBag") },
    { path: "/wishlist", label: t("base.ownSavelist") },
  ];

  const company = siteSettings.companyInfoVisible
    ? {
        name: siteSettings.companyName.trim(),
        address: siteSettings.companyAddress.trim(),
        phone: siteSettings.companyPhone.trim(),
        email: siteSettings.companyEmail.trim(),
      }
    : null;
  const showCompany = Boolean(
    company &&
    (company.name || company.address || company.phone || company.email),
  );

  const openShare = (network: "facebook" | "twitter" | "whatsapp") => {
    const url = window.location.href;
    const targets = getReferralShareTargets(url, siteName);
    window.open(
      targets[network],
      "_blank",
      "noopener,noreferrer,width=640,height=480",
    );
  };

  return (
    <footer className="zivo-base-bar">
      <div className="zivo-storefrontsite-basebar-insidepart">
        <div className="zivo-storefrontsite-basebar-maker">
          {logoSrc ? (
            <NextImage
              key={logoSrc}
              src={logoSrc}
              alt={siteName}
              width={0}
              height={0}
              sizes="220px"
              style={{ width: "auto", objectFit: "contain" }}
              className="zivo-storefrontsite-basebar-markimg"
            />
          ) : (
            <span className="zivo-shop-titletext-markimg">{siteName}</span>
          )}
          <p className="zivo-storefrontsite-basebar-sampleish">
            {t("base.shopLine")}
          </p>
          {showCompany && company ? (
            <address className="zivo-storefrontsite-basebar-firm">
              {company.name ? <span>{company.name}</span> : null}
              {company.address ? <span>{company.address}</span> : null}
              {company.phone ? (
                <a href={`tel:${company.phone.replace(/\s/g, "")}`}>
                  {company.phone}
                </a>
              ) : null}
              {company.email ? (
                <a href={`mailto:${company.email}`}>{company.email}</a>
              ) : null}
            </address>
          ) : null}
        </div>

        <nav
          className="zivo-storefrontsite-basebar-anchors"
          aria-label={siteName}
        >
          {officialLinks.length > 0 ? (
            <div className="zivo-storefrontsite-basebar-lane">
              <h4 className="zivo-storefrontsite-basebar-lane-headingtext">
                {t("base.houseHeading")}
              </h4>
              {officialLinks.map((link) => (
                <Link
                  key={link.path}
                  href={link.path}
                  className="zivo-storefrontsite-basebar-anchor"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ) : null}
          <div className="zivo-storefrontsite-basebar-lane">
            <h4 className="zivo-storefrontsite-basebar-lane-headingtext">
              {t("base.storefrontHeading")}
            </h4>
            {shopLinks.map((link) => (
              <Link
                key={link.path}
                href={link.path}
                className="zivo-storefrontsite-basebar-anchor"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="zivo-storefrontsite-basebar-lane">
            <h4 className="zivo-storefrontsite-basebar-lane-headingtext">
              {t("base.ownMemberHeading")}
            </h4>
            {accountLinks.map((link) => (
              <Link
                key={link.path}
                href={link.path}
                className="zivo-storefrontsite-basebar-anchor"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <div className="zivo-storefrontsite-basebar-foot">
        <div className="zivo-storefrontsite-basebar-foot-begin">
          <span className="zivo-storefrontsite-basebar-rights">
            © {siteName}. {t("base.everyClaimsKept")}
          </span>
          <div className="zivo-storefrontsite-basebar-foot-utensils">
            <LanguageSwitcher size="small" />
            <div
              className="zivo-storefrontsite-basebar-tenders"
              aria-label="Accepted tenders"
            >
              <span
                className="zivo-storefrontsite-basebar-tendering-markimg"
                title="Stripe"
              >
                <StripeIcon size={18} />
              </span>
              <span
                className="zivo-storefrontsite-basebar-tendering-markimg"
                title="PayPal"
              >
                <PayPalIcon size={18} />
              </span>
            </div>
          </div>
        </div>
        <div className="zivo-storefrontsite-basebar-finish">
          <div
            className="zivo-storefrontsite-basebar-passon"
            aria-label={t("base.passonAlong")}
          >
            <span className="zivo-storefrontsite-basebar-passon-caption">
              {t("base.passonAlong")}
            </span>
            <button
              type="button"
              className="zivo-storefrontsite-basebar-network-anchor"
              aria-label="X"
              onClick={() => openShare("twitter")}
            >
              <XIcon />
            </button>
            <button
              type="button"
              className="zivo-storefrontsite-basebar-network-anchor"
              aria-label="Facebook"
              onClick={() => openShare("facebook")}
            >
              <FacebookIcon />
            </button>
            <button
              type="button"
              className="zivo-storefrontsite-basebar-network-anchor"
              aria-label="WhatsApp"
              onClick={() => openShare("whatsapp")}
            >
              <WhatsAppIcon />
            </button>
          </div>
          <button
            type="button"
            className="zivo-storefrontsite-basebar-network-anchor zivo-storefrontsite-basebar-head"
            aria-label={t("base.returnTowardHead")}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <KeyboardArrowUpIcon sx={{ fontSize: 20 }} />
          </button>
        </div>
      </div>
    </footer>
  );
}
