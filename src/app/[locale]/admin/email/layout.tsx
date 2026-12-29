"use client";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref, publicAdminPathname } from "@/lib/admin/adminPaths";

import { useMemo } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Button, Tab, Tabs } from "@mui/material";
import AdminLink from "@/components/admin/AdminLink";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  EmailSetupProvider,
  useEmailSetupReady,
} from "@/components/admin/email/EmailSetupContext";
import { useUnreadInboundEmails } from "@/hooks/useUnreadInboundEmails";

const TABS = [
  { key: "outbox", path: "/outbox" },
  { key: "inbox", path: "/inbox" },
  { key: "compose", path: "/compose" },
] as const;

export default function EmailAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <EmailSetupProvider>
      <EmailAdminShell>{children}</EmailAdminShell>
    </EmailSetupProvider>
  );
}

function EmailAdminShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const { count, countLabel } = useUnreadInboundEmails();
  const mailReady = useEmailSetupReady();

  const base = adminHref(locale, "/admin/email");
  const active = useMemo(() => {
    const current = publicAdminPathname(pathname, locale);
    if (current.startsWith(`${base}/compose`)) return "compose";
    if (current.startsWith(`${base}/inbox`)) return "inbox";
    return "outbox";
  }, [base, locale, pathname]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("email.moduleTitle")}
        subtitle={t("email.moduleIntro")}
      />
      <Tabs
        value={active}
        onChange={(_, value: (typeof TABS)[number]["key"]) => {
          const tab = TABS.find((item) => item.key === value);
          if (tab) router.push(`${base}${tab.path}`);
        }}
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab value="outbox" label={t("email.tabOutbox")} />
        <Tab
          value="inbox"
          label={
            count > 0
              ? t("email.tabInboxWithCount", { count: countLabel })
              : t("email.tabInbox")
          }
        />
        <Tab value="compose" label={t("email.tabCompose")} />
      </Tabs>
      {mailReady === false ? (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              component={AdminLink}
              href="/admin/system/email-settings"
            >
              {t("email.goToImapSettings")}
            </Button>
          }
        >
          {t("email.notConfigured")}
        </Alert>
      ) : null}
      {children}
    </AdminPage>
  );
}
