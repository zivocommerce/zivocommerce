"use client";

import { Add } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNotificationList from "../components/AdminNotificationList";

export default function AdminNotificationListPage() {
  const t = useTranslations("admin");

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("support.notificationsTitle")}
        subtitle={t("support.notificationsSubtitle")}
        actions={
          <AdminNavButton href="/support/send" startIcon={<Add />}>
            {t("support.send")}
          </AdminNavButton>
        }
      />
      <AdminNotificationList />
    </AdminPage>
  );
}
