import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import NotFoundContent from "@/components/common/NotFoundContent";
import { siteConfig } from "@/config/site.config";
import { getShopMessages } from "@/i18n/frontendMessageCatalog";
import { getPrimaryContentLanguage } from "@/i18n/localeRegistry";
import { DEFAULT_SITE_TIMEZONE } from "@/lib/kit/siteTimezone";

import "@/styles/frontend/default/zivo/index.css";

type ShopMessages = {
  missing: { heading: string; note: string; returnStart: string };
};

export default function RootNotFound() {
  const lang = getPrimaryContentLanguage();
  const frontend = getShopMessages(lang) as AbstractIntlMessages & ShopMessages;

  return (
    <html lang={lang}>
      <body>
        <NextIntlClientProvider
          locale={siteConfig.defaultLocale}
          messages={{ frontend }}
          timeZone={DEFAULT_SITE_TIMEZONE}
        >
          <div className="zivo-shell" data-theme="zivo">
            <main>
              <NotFoundContent
                title={frontend.missing.heading}
                message={frontend.missing.note}
                backHome={frontend.missing.returnStart}
                homeHref="/"
              />
            </main>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
