"use client";

import { useParams } from "next/navigation";
import { useCallback } from "react";
import { siteConfig } from "@/config/site.config";
import { adminHref } from "@/lib/admin/adminPaths";

/** Storefront `[locale]` param from the internal `/[locale]/admin/...` rewrite. */
export function useStorefrontLocale(): string {
  const params = useParams();
  return (params?.locale as string) ?? siteConfig.defaultLocale;
}

export function useAdminHref(): (adminPath: string) => string {
  const locale = useStorefrontLocale();
  return useCallback((path: string) => adminHref(locale, path), [locale]);
}
