"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { AuthFeedbackStatus } from "@/components/auth/AuthFeedbackShell";
import { startNavigationProgress } from "@/utils/navigationProgress";
import { clearAdminLoginAuditFlag } from "@/lib/admin/recordAdminLogin";
import { localizedPath } from "@/i18n/localizedPath";

const COUNTDOWN_SECONDS = 3;

export default function LogoutPage() {
  const locale = useLocale();
  const t = useTranslations("frontend");
  const router = useRouter();
  const homeHref = localizedPath(locale, "/");
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [signOutStatus, setSignOutStatus] = useState<
    "pending" | "complete" | "failed"
  >("pending");
  const signOutRequest = useRef<Promise<void> | null>(null);
  const hasNavigatedRef = useRef(false);

  const markLeaving = () => {
    hasNavigatedRef.current = true;
  };

  useEffect(() => {
    let active = true;
    signOutRequest.current ??= signOutSessions();
    void signOutRequest.current.then(
      () => {
        if (active) setSignOutStatus("complete");
      },
      () => {
        if (active) setSignOutStatus("failed");
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (signOutStatus !== "complete" || hasNavigatedRef.current) return;
    if (countdown <= 0) {
      hasNavigatedRef.current = true;
      startNavigationProgress();
      router.replace(homeHref);
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, homeHref, router, signOutStatus]);

  if (signOutStatus === "pending") return null;
  if (signOutStatus === "failed") {
    return (
      <div className="zivo-signin-screen zivo-gate-replynote-screen">
        <div className="zivo-signin-holder zivo-gate-replynote-frame">
          <p role="alert">{t("shared.fault")}</p>
          <button type="button" onClick={() => window.location.reload()}>
            {t("gate.enterAway")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <AuthFeedbackStatus
      variant="logout"
      countdown={Math.max(countdown, 0)}
      actionHref={homeHref}
      onAction={markLeaving}
    />
  );
}

async function signOutSessions() {
  clearAdminLoginAuditFlag();
  const { error } = await getGen3BrowserClient().auth.signOut();
  if (error) throw error;
}
