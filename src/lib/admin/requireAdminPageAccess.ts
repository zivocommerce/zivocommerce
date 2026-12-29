import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_RETURN_PATH_HEADER,
  parseAdminReturnPath,
} from "./adminReturnPath";
import { readGen3AdminAccess } from "./gen3AdminAccess.server";
import {
  adminUiLangToStorefrontLocale,
  ADMIN_LANG_COOKIE,
  resolveAdminUiLang,
} from "./adminUiLocale";
import { localizedPath } from "@/i18n/localizedPath";

export async function requireAdminPageAccess(): Promise<void> {
  const headerStore = await headers();
  const cookieStore = await cookies();
  const access = await readGen3AdminAccess(cookieStore);
  if (access === "admin") return;

  const locale = adminUiLangToStorefrontLocale(
    resolveAdminUiLang(
      cookieStore.get(ADMIN_LANG_COOKIE)?.value,
      headerStore.get("accept-language"),
    ),
  );
  if (access === "denied") redirect(localizedPath(locale, "/"));

  const next =
    parseAdminReturnPath(headerStore.get(ADMIN_RETURN_PATH_HEADER)) ?? "/admin";
  redirect(
    localizedPath(locale, "/login") + "?" + new URLSearchParams({ next }),
  );
}
