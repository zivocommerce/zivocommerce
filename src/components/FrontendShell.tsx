"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import SiteNavigation from "@/components/user/SiteNavigation";
import SiteFooter from "@/components/user/SiteFooter";
import CtaBanner from "@/components/user/CtaBanner";
import CookieConsentBanner from "@/components/common/CookieConsentBanner";
import LiveChatWidget from "@/components/common/LiveChatWidget";
import ThemeStudio from "@/components/common/ThemeStudio";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { captureReferralFromUrl } from "@/utils/referral";
import { useVisitorTracking } from "@/hooks/useVisitorTracking";
import { useAnalyticsConsentGate } from "@/hooks/useAnalyticsConsentGate";

function useStorefrontAdmin(enabled: boolean) {
  const { status: authStatus, userId } = useGen3Session();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!enabled || authStatus !== "authenticated") {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    void Promise.resolve(getGen3BrowserClient().rpc("can_manage_catalog"))
      .then(({ data }) => {
        if (!cancelled) setIsAdmin(data === true);
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authStatus, enabled, userId]);

  return enabled && isAdmin;
}

export default function FrontendShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.includes("/admin");
  const isSetup = pathname.includes("/setup");
  const siteSettings = useSiteSettings();
  const showThemeStudio = useStorefrontAdmin(siteSettings.themeStudio);

  // Warm the analytics consent gate as early as the storefront shell mounts.
  useAnalyticsConsentGate();
  useVisitorTracking(true);

  useEffect(() => {
    captureReferralFromUrl();
  }, [pathname]);

  // Keep theme/CSS scope for setup (no chrome). Admin stays unwrapped.
  if (isAdmin) return <>{children}</>;

  if (isSetup) {
    return (
      <div className="zivo-shell" data-theme="zivo">
        {children}
      </div>
    );
  }

  return (
    <div className="zivo-shell" data-theme="zivo">
      <LiveChatWidget />
      <SiteNavigation />
      <main>{children}</main>
      <CtaBanner />
      <SiteFooter />
      <CookieConsentBanner />
      <ThemeStudio visible={showThemeStudio} published={siteSettings.theme} />
    </div>
  );
}
