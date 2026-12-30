import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { DEFAULT_SITE_TIMEZONE } from "@/lib/kit/siteTimezone";
import ThemeRegistry from "@/components/ThemeRegistry";
import GoogleAnalytics from "@/components/common/GoogleAnalytics";
import DomTranslationGuard from "@/components/common/DomTranslationGuard";
import { StorefrontChrome } from "@/components/storefront/StorefrontChrome";
import { readStorefrontDataRevision } from "@/lib/cache/readStorefrontRevision";

import "nprogress/nprogress.css";
import "@/styles/frontend/default/zivo/index.css";

/** All installed locales: Admin stays reachable even when a locale is disabled publicly. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;

  const { children } = props;

  const { locale } = params;

  if (!routing.locales.includes(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  // Await chrome in the layout so notFound() can still set HTTP 404.
  // A Suspense fallback here starts streaming and freezes the status at 200.
  await readStorefrontDataRevision();
  const messages = await getMessages({ locale });

  return (
    <html lang={locale}>
      <link
        rel="ard"
        href="/.well-known/ard.json"
        type="application/ard+json"
      />
      <body>
        <DomTranslationGuard />
        <GoogleAnalytics />
        <ThemeRegistry>
          <NextIntlClientProvider
            key={locale}
            locale={locale}
            messages={messages}
            timeZone={DEFAULT_SITE_TIMEZONE}
          >
            <StorefrontChrome locale={locale}>{children}</StorefrontChrome>
          </NextIntlClientProvider>
        </ThemeRegistry>
      </body>
    </html>
  );
}
