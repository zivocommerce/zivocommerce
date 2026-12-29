import { DEFAULT_URL_LOCALE, INSTALLED_LOCALES } from "@/lib/kit/localeConfig";

export const siteConfig = {
  name: "ZivoCommerce",
  url: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
  /**
   * Installed URL locales, the primary locale and the missing-translation
   * fallback languages are set in `src/lib/kit/localeConfig.ts`.
   */
  locales: INSTALLED_LOCALES,
  defaultLocale: DEFAULT_URL_LOCALE,
  /**
   * Official import pack id. Must match `theme` in each pack's
   * `official-pack.json`. Static storefront images: `src/config/themeAssets.ts`
   * (see docs/guide/customization/01-brand-and-assets.md).
   */
  officialImportTheme: "zivo",
  pagination: {
    productsPerPage: 20,
    tagsPerPage: 200,
    /** Homepage collection / sale product rails. */
    homeProducts: 8,
    /** Hide the sale rail unless at least this many items are discounted. */
    homeSaleMin: 2,
    /** Homepage journal strip (two rows if the grid is 3-wide). */
    homeBlogPosts: 6,
    /** `/blog` and `/blog/{category}` pages. */
    blogPostsPerPage: 8,
    /** Header Media dropdown: root journal categories before "View all". */
    blogNavSubmenu: 8,
  },
} as const;

export type SiteLocale = (typeof siteConfig.locales)[number];
export type OfficialImportTheme = (typeof siteConfig)["officialImportTheme"];
