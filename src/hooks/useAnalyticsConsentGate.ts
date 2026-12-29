"use client";

import type { CookieTranslations } from "@/config/cookieConsent";
import { useEffect, useState } from "react";
import {
  canCollectAnalytics,
  configureAnalyticsConsentGate,
  isCookieConsentRequired,
  subscribeAnalyticsConsentChanged,
} from "@/lib/privacy/analyticsConsent";
import { fetchCookieConsentConfig } from "@/lib/privacy/fetchCookieConsentConfig";

/**
 * Loads public cookie-consent config and keeps a reactive canCollect flag.
 */
export function useAnalyticsConsentGate() {
  const [consentRequired, setConsentRequired] = useState(false);
  const [canCollect, setCanCollect] = useState(false);
  const [copy, setCopy] = useState<CookieTranslations>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void fetchCookieConsentConfig().then((config) => {
      if (cancelled) return;
      configureAnalyticsConsentGate({ required: config.enabled });
      setCopy(config.copy);
      setConsentRequired(config.enabled);
      setCanCollect(canCollectAnalytics());
      setReady(true);
    });

    const unsubscribe = subscribeAnalyticsConsentChanged(() => {
      setConsentRequired(isCookieConsentRequired());
      setCanCollect(canCollectAnalytics());
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return { ready, consentRequired, canCollect, copy };
}
