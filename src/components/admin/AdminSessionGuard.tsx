"use client";

import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import { useLocale, useTranslations } from "next-intl";
import { localizedPath } from "@/i18n/localizedPath";
import {
  adminUiLangToStorefrontLocale,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { parseAdminReturnPath } from "@/lib/admin/adminReturnPath";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { recordAdminLoginOnce } from "@/lib/admin/recordAdminLogin";
import AdminErrorDialog from "./AdminErrorDialog";
import AdminLoading from "@/components/admin/AdminLoading";

export default function AdminSessionGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const storefrontLocale = adminUiLangToStorefrontLocale(
    isAdminUiLang(locale) ? locale : DEFAULT_ADMIN_UI_LANG,
  );
  const t = useTranslations("admin");
  const { status, userId } = useGen3Session();
  const [approvedUser, setApprovedUser] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let checking = false;
    const login = () => {
      const next =
        parseAdminReturnPath(location.pathname + location.search) ?? "/admin";
      location.replace(
        localizedPath(storefrontLocale, "/login") +
          "?" +
          new URLSearchParams({ next }),
      );
    };

    setApprovedUser(null);
    setFailed(status === "unavailable");
    if (status === "unauthenticated") {
      login();
      return;
    }
    if (status !== "authenticated" || !userId) return;

    async function verify() {
      if (checking) return;
      checking = true;
      try {
        const result = await getGen3BrowserClient().rpc("can_manage_catalog");
        if (!active) return;
        if (result.status === 401) return login();
        if (result.status === 403 || result.data === false) {
          setApprovedUser(null);
          location.replace(localizedPath(storefrontLocale, "/"));
          return;
        }
        if (result.error || result.data !== true) throw result.error;
        setFailed(false);
        setApprovedUser(userId);
        if (userId) void recordAdminLoginOnce(userId);
      } catch {
        if (active) {
          setFailed(true);
          setApprovedUser(null);
        }
      } finally {
        checking = false;
      }
    }

    void verify();
    const timer = window.setInterval(verify, 60_000);
    window.addEventListener("focus", verify);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", verify);
    };
  }, [status, userId, attempt, storefrontLocale]);

  if (failed) {
    return (
      <AdminErrorDialog
        message={t("common.loadFailed")}
        action={
          <Button
            type="button"
            variant="outlined"
            onClick={() => {
              if (status === "unavailable") {
                window.location.reload();
                return;
              }
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {t("common.retry")}
          </Button>
        }
      />
    );
  }
  if (status !== "authenticated" || approvedUser !== userId || !approvedUser)
    return <AdminLoading />;
  return <>{children}</>;
}
