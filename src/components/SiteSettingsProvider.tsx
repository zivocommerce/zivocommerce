"use client";

import { createContext, useContext, useLayoutEffect } from "react";
import type { SiteSettings } from "@/config/siteSettings";
import { getDefaultSiteSettings } from "@/config/siteSettings";
import { setDefaultAdminTimeZone } from "@/lib/site/siteTimezone";

const SiteSettingsContext = createContext<SiteSettings>(
  getDefaultSiteSettings(),
);

export function SiteSettingsProvider({
  children,
  settings,
}: {
  children: React.ReactNode;
  settings: SiteSettings;
}) {
  // Admin date helpers only; storefront must not rely on this module default.
  setDefaultAdminTimeZone(settings.timezone);
  useLayoutEffect(() => {
    setDefaultAdminTimeZone(settings.timezone);
  }, [settings.timezone]);

  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
