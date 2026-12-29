import { getInstalledLanguageCodes } from "@/i18n/localeRegistry";
import { getShopMessages } from "@/i18n/frontendMessageCatalog";
import CookieConsentSettings from "./CookieConsentSettings";

export default function CookieConsentSettingsPage() {
  const defaults = Object.fromEntries(
    getInstalledLanguageCodes().map((lang) => [
      lang,
      (() => {
        const privacy = (
          getShopMessages(lang) as {
            privacy: { heading: string; note: string; allow: string };
          }
        ).privacy;
        return {
          title: privacy.heading,
          message: privacy.note,
          accept: privacy.allow,
        };
      })(),
    ]),
  );
  return <CookieConsentSettings defaults={defaults} />;
}
