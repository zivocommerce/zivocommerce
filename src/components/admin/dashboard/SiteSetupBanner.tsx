"use client";

import { useEffect, useState } from "react";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { Alert, Button } from "@mui/material";
import { useTranslations } from "next-intl";
import AdminLink from "@/components/admin/AdminLink";
import {
  fetchSiteSetupWarnings,
  type SiteSetupWarning,
} from "@/lib/admin/fetchSiteSetupWarnings";
import { siteSetupWarningHref } from "@/lib/admin/siteSetupWarnings";

export default function SiteSetupBanner() {
  const t = useTranslations("admin.dashboard.setupBanner");
  const { authStatus } = useAuthSession();
  const [warnings, setWarnings] = useState<SiteSetupWarning[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const next = await fetchSiteSetupWarnings(window.location.hostname);
        if (!cancelled) setWarnings(next);
      } catch (error) {
        console.error("Failed to load site setup warnings:", error);
        if (!cancelled) setWarnings([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  if (loading || warnings.length === 0) return null;

  const primary = warnings[0];

  return (
    <Alert
      severity="info"
      className="admin-dashboard-setup-banner"
      action={
        <Button
          component={AdminLink}
          href={siteSetupWarningHref(primary.id)}
          size="small"
          color="inherit"
          variant="outlined"
        >
          {t(`actions.${primary.id}`)}
        </Button>
      }
    >
      <strong>{t("title")}</strong>
      <div className="admin-dashboard-setup-banner-items">
        {warnings.map((warning) => (
          <p key={warning.id}>
            <AdminLink href={siteSetupWarningHref(warning.id)}>
              {t(`items.${warning.id}`)}
            </AdminLink>
          </p>
        ))}
      </div>
    </Alert>
  );
}
