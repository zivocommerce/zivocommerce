"use client";

import { useEffect, useState } from "react";
import CookieConsentDialog from "./CookieConsentDialog";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { resolveCookieCopy } from "@/config/cookieConsent";
import { localeToLang } from "@/i18n/localeRegistry";
import { useLocale, useTranslations } from "next-intl";
import {
  getConsentStatus,
  grantConsent,
  isCookieConsentRequired,
  subscribeAnalyticsConsentChanged,
} from "@/lib/privacy/analyticsConsent";
import { useAnalyticsConsentGate } from "@/hooks/useAnalyticsConsentGate";

export default function CookieConsentBanner() {
  const [show, setShow] = useState(false);
  const t = useTranslations("frontend");
  const locale = useLocale();
  const settings = useSiteSettings();
  const { ready, consentRequired, copy } = useAnalyticsConsentGate();

  useEffect(() => {
    if (!ready) {
      setShow(false);
      return;
    }

    const sync = () => {
      setShow(consentRequired && getConsentStatus() !== "granted");
    };

    sync();
    return subscribeAnalyticsConsentChanged(sync);
  }, [ready, consentRequired]);

  const handleAccept = () => {
    grantConsent();
    if (isCookieConsentRequired() || consentRequired) {
      setShow(false);
    }
  };

  const text = resolveCookieCopy(
    {
      title: t.raw("privacy.heading"),
      message: t.raw("privacy.note"),
      accept: t.raw("privacy.allow"),
    },
    copy[localeToLang(locale)],
    getSiteDisplayName(settings, locale),
  );
  return (
    <CookieConsentDialog open={show} copy={text} onAccept={handleAccept} />
  );
}
