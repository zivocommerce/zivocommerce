"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAnalyticsConsentGate } from "@/hooks/useAnalyticsConsentGate";
import { fetchGoogleAnalyticsConfig } from "@/lib/analytics/fetchGoogleAnalyticsConfig";
import { isValidGaMeasurementId } from "@/config/googleAnalytics";

function trackPageView(gaId: string) {
  if (!gaId || typeof window.gtag !== "function") return;
  window.gtag("event", "page_view", {
    page_path: window.location.pathname + window.location.search,
  });
}

export default function GoogleAnalytics() {
  const pathname = usePathname();
  const isAdmin = pathname.includes("/admin");
  const [gaId, setGaId] = useState("");
  const [ready, setReady] = useState(false);
  const { canCollect } = useAnalyticsConsentGate();

  useEffect(() => {
    let cancelled = false;

    void fetchGoogleAnalyticsConfig().then((config) => {
      if (cancelled) return;
      const id = config.measurementId;
      setGaId(id && isValidGaMeasurementId(id) ? id : "");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || isAdmin || !gaId || !canCollect) return;
    trackPageView(gaId);
  }, [pathname, isAdmin, ready, canCollect, gaId]);

  if (!gaId || isAdmin || !canCollect) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${gaId}', { send_page_view: false });
        `}
      </Script>
    </>
  );
}
