import AdminErrorProvider from "@/components/admin/AdminErrorProvider";
import { cookies, headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import AdminLayoutClient from "@/components/admin/AdminLayout";
import { requireAdminPageAccess } from "@/lib/admin/requireAdminPageAccess";
import {
  ADMIN_LANG_COOKIE,
  resolveAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import adminZh from "@/i18n/locales/admin/zh.json";
import adminEn from "@/i18n/locales/admin/en.json";
import { StoreCommerceProvider } from "@/components/StoreCommerceProvider";
import { getStoreCommerce } from "@/lib/commerce/fetchStoreCommerce";
import { DEFAULT_SITE_TIMEZONE } from "@/lib/kit/siteTimezone";

const ADMIN_MESSAGES = {
  zh: adminZh,
  en: adminEn,
} as const;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminPageAccess();

  const cookieStore = await cookies();
  const headerStore = await headers();
  const adminUiLang = resolveAdminUiLang(
    cookieStore.get(ADMIN_LANG_COOKIE)?.value,
    headerStore.get("accept-language"),
  );
  const adminCatalog = ADMIN_MESSAGES[adminUiLang];
  const storeCommerce = await getStoreCommerce();

  return (
    <NextIntlClientProvider
      locale={adminUiLang}
      messages={{ admin: adminCatalog }}
      timeZone={DEFAULT_SITE_TIMEZONE}
    >
      <StoreCommerceProvider settings={storeCommerce}>
        <AdminErrorProvider>
          <AdminLayoutClient>{children}</AdminLayoutClient>
        </AdminErrorProvider>
      </StoreCommerceProvider>
    </NextIntlClientProvider>
  );
}
