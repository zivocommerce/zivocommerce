import { siteConfig, type OfficialImportTheme } from "@/config/site.config";

/**
 * Static storefront imagery for the active demo theme (not Admin-managed).
 * Replace paths here when rebranding — see docs/guide/customization/01-brand-and-assets.md
 */
export type ThemeAssetSet = {
  brandLogo: string;
  brandLogoWhite: string;
  favicon: string;
};

const THEME_ASSETS: Record<OfficialImportTheme, ThemeAssetSet> = {
  zivo: {
    brandLogo: "/frontend/zivo/other/zivo-brand-logo.png",
    brandLogoWhite: "/frontend/zivo/other/zivo-brand-logo-white.png",
    favicon: "/frontend/zivo/other/zivo-favicon.png",
  },
};

export function getThemeAssets(
  theme: OfficialImportTheme = siteConfig.officialImportTheme,
): ThemeAssetSet {
  return THEME_ASSETS[theme];
}

/** Active theme assets (follows `siteConfig.officialImportTheme`). */
export const themeAssets = getThemeAssets();
