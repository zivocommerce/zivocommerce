import { getRequestConfig } from "next-intl/server";
import { DEFAULT_SITE_TIMEZONE } from "@/lib/kit/siteTimezone";
import { routing } from "./routing";
import { localeToLang } from "@/i18n/localeRegistry";
import {
  getBillMessages,
  getShopMessages,
} from "@/i18n/frontendMessageCatalog";

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;
  if (!locale || !routing.locales.includes(locale as never)) {
    locale = routing.defaultLocale;
  }
  const lang = localeToLang(locale);
  return {
    locale,
    // SSR may have no system time zone, including on the standalone 404 page.
    timeZone: DEFAULT_SITE_TIMEZONE,
    messages: {
      frontend: getShopMessages(lang),
      bill: getBillMessages(lang),
    },
  };
});
