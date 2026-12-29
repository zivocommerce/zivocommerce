import {
  getBlogNavSubmenu,
  getPlacementBanner,
  getStorefrontHeaderMenu,
} from "@/lib/data/site";
import { getFooterOfficialLinks } from "@/lib/data/content";
import {
  BANNER_POSITION_CTA,
  BANNER_POSITION_PAGE_HERO,
} from "@/lib/banners/positions";
import { PageChromeProvider } from "@/components/PageChromeProvider";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { getStoreCommerce } from "@/lib/commerce/fetchStoreCommerce";
import { getAfterSalesConfig } from "@/lib/returns/fetchAfterSalesConfig";
import { fetchStorefrontEnabledLocales } from "@/lib/i18n/fetchStorefrontEnabledLocales";
import { SiteContentProvider } from "@/components/SiteContentProvider";
import { SiteSettingsProvider } from "@/components/SiteSettingsProvider";
import { StoreCommerceProvider } from "@/components/StoreCommerceProvider";
import { AfterSalesProvider } from "@/components/AfterSalesProvider";
import { EnabledLocalesProvider } from "@/components/EnabledLocalesProvider";
import AuthSessionProvider from "@/components/auth/AuthSessionProvider";
import FrontendShell from "@/components/FrontendShell";
import NavigationProgress from "@/components/common/NavigationProgress";
import { readStorefrontDataRevision } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { themeChoiceToCss } from "@/lib/theme/themePresets";

/** Painted before the layout's data requests finish, so the first byte is not a blank document. */
export function StorefrontChromeFallback() {
  return (
    <div
      className="zivo-shell zivo-shopface-trim-spare"
      data-theme="zivo"
      aria-busy="true"
    >
      <div className="zivo-shopface-trim-spare-rail" aria-hidden>
        <div className="zivo-shopface-trim-spare-head" />
      </div>
      <main />
    </div>
  );
}

export async function StorefrontChrome({
  locale,
  children,
}: {
  locale: string;
  children: React.ReactNode;
}) {
  await readStorefrontDataRevision();
  const [
    blogSubmenu,
    siteSettings,
    enabledLocales,
    storeCommerce,
    afterSales,
    pageHero,
    cta,
    headerMenu,
    footerLinks,
  ] = await Promise.all([
    getBlogNavSubmenu(locale),
    getSiteSettings(),
    fetchStorefrontEnabledLocales(),
    getStoreCommerce(),
    getAfterSalesConfig(),
    getPlacementBanner(locale, BANNER_POSITION_PAGE_HERO),
    getPlacementBanner(locale, BANNER_POSITION_CTA),
    getStorefrontHeaderMenu(locale),
    getFooterOfficialLinks(locale).catch((error) => {
      rethrowStorefrontCacheSignal(error);
      return [];
    }),
  ]);

  const themeCss = themeChoiceToCss(siteSettings.theme);

  return (
    <SiteSettingsProvider settings={siteSettings}>
      {themeCss ? (
        <style
          data-zivo-look-live=""
          dangerouslySetInnerHTML={{ __html: themeCss }}
        />
      ) : null}
      <StoreCommerceProvider settings={storeCommerce}>
        <AfterSalesProvider config={afterSales}>
          <EnabledLocalesProvider locales={enabledLocales}>
            <SiteContentProvider
              blogSubmenu={blogSubmenu.items}
              blogSubmenuHasMore={blogSubmenu.hasMore}
              headerMenu={headerMenu}
              footerLinks={footerLinks}
            >
              <AuthSessionProvider>
                <NavigationProgress />
                <PageChromeProvider pageHero={pageHero} cta={cta}>
                  <FrontendShell>{children}</FrontendShell>
                </PageChromeProvider>
              </AuthSessionProvider>
            </SiteContentProvider>
          </EnabledLocalesProvider>
        </AfterSalesProvider>
      </StoreCommerceProvider>
    </SiteSettingsProvider>
  );
}
