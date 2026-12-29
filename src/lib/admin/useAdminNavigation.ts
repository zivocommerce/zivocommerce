"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { adminHref } from "@/lib/admin/adminPaths";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";

/** next/navigation router. Admin paths stay on `/admin`. */
export function useAdminNavigation() {
  const locale = useStorefrontLocale();
  const router = useRouter();

  const push = useCallback(
    (adminPath: string) => router.push(adminHref(locale, adminPath)),
    [locale, router],
  );

  const replace = useCallback(
    (adminPath: string) => router.replace(adminHref(locale, adminPath)),
    [locale, router],
  );

  return { push, replace };
}
