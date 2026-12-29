"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import type { useGen3AuthStatus } from "@/hooks/useGen3AuthStatus";
import { localizedPath } from "@/i18n/localizedPath";
import { LOGIN_PATH, rememberCurrentPathForLogin } from "@/utils/requireAuth";

/** Send signed-out visitors to login and bring them back here afterwards. */
export function useLoginRedirect(
  status: ReturnType<typeof useGen3AuthStatus>,
  enabled = true,
) {
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (!enabled || status !== "unauthenticated") return;
    rememberCurrentPathForLogin();
    router.replace(localizedPath(locale, LOGIN_PATH));
  }, [enabled, locale, router, status]);
}
