import { defineRouting } from "next-intl/routing";
import { createNavigation } from "next-intl/navigation";
import { siteConfig } from "@/config/site.config";

const locales = [...siteConfig.locales] as [string, ...string[]];

export const routing = defineRouting({
  locales,
  defaultLocale: siteConfig.defaultLocale,
  localePrefix: "as-needed",
  // Root `/` stays on defaultLocale; do not bounce via Accept-Language / NEXT_LOCALE.
  localeDetection: false,
  // Middleware alternate links use the URL segment, which is not always a BCP-47 code.
  alternateLinks: false,
});

export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
