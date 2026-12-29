import { getRequestConfig } from "next-intl/server";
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
    messages: {
      frontend: getShopMessages(lang),
      bill: getBillMessages(lang),
    },
  };
});
