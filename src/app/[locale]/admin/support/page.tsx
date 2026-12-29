"use client";

import { Add } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminTicketList from "./components/AdminTicketList";

export default function AdminTicketListPage() {
  const t = useTranslations("admin");

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("support.ticketsTitle")}
        subtitle={t("support.ticketsSubtitle")}
        actions={
          <AdminNavButton href="/support/create" startIcon={<Add />}>
            {t("support.create")}
          </AdminNavButton>
        }
      />
      <AdminTicketList />
    </AdminPage>
  );
}
