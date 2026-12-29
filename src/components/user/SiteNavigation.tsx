"use client";

import { Link, useRouter } from "@/i18n/routing";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { AppBar, Toolbar, Box, IconButton } from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import NavigationTopBar, { NavSearch } from "./navigation/TopBar";
import DesktopNav from "./navigation/DesktopNav";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import MobileDrawer from "./navigation/MobileDrawer";
import NavIcons from "./navigation/NavIcons";
import CartPreviewDrawer from "./navigation/CartPreviewDrawer";
import ProfileMenu from "./navigation/ProfileMenu";
import { useSiteContent } from "@/components/SiteContentProvider";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";
import { startNavigationProgress } from "@/utils/navigationProgress";
import LocaleSuggestBanner from "@/components/common/LocaleSuggestBanner";

export default function SiteNavigation() {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const router = useRouter();
  const { status: authStatus, email } = useGen3Session();
  const [searchQuery, setSearchQuery] = useState("");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSubmenu, setDrawerSubmenu] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [profileMenuAnchor, setProfileMenuAnchor] =
    useState<null | HTMLElement>(null);
  const [navVisible, setNavVisible] = useState(true);
  const lastScrollY = useRef(0);

  const closeHeaderMenus = useCallback(() => {
    setProfileMenuAnchor(null);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY < 200) {
        setNavVisible(true);
      } else if (currentY > lastScrollY.current + 80) {
        setNavVisible(false);
        closeHeaderMenus();
        lastScrollY.current = currentY;
      } else if (currentY < lastScrollY.current - 10) {
        setNavVisible(true);
        lastScrollY.current = currentY;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [closeHeaderMenus]);

  useEffect(() => {
    const compactHeader = window.matchMedia("(max-width: 899px)");
    const closeOnLayoutChange = () => closeHeaderMenus();
    compactHeader.addEventListener("change", closeOnLayoutChange);
    return () =>
      compactHeader.removeEventListener("change", closeOnLayoutChange);
  }, [closeHeaderMenus]);

  const getLocalizedPath = useCallback((path: string) => path || "/", []);

  const { blogSubmenu, blogSubmenuHasMore, headerMenu } = useSiteContent();
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings, locale);
  const logoSrc = resolveSiteAssetUrl(
    siteSettings.logoUrl,
    siteName,
    siteSettings.cacheVersion,
  );

  const fallbackNavItems = useMemo(() => {
    const productsSubmenu = [
      { path: getLocalizedPath("/products"), label: t("mast.everyShelfitems") },
      {
        path: getLocalizedPath("/categories"),
        label: t("groups.heading"),
      },
      { path: getLocalizedPath("/brands"), label: t("mast.everyMakers") },
      {
        path: getLocalizedPath("/tags"),
        label: t("mast.everyLabelmarks"),
      },
    ];

    const mediaSubmenu = [
      ...blogSubmenu.map((item) => ({
        path: getLocalizedPath(item.path),
        label: item.label,
      })),
      ...(blogSubmenuHasMore
        ? [
            {
              path: getLocalizedPath("/blog"),
              label: t("mast.lookatEvery"),
            },
          ]
        : []),
    ];

    const items = [
      { path: getLocalizedPath(""), label: t("mast.start") },
      {
        path: getLocalizedPath("/products"),
        label: t("mast.shelfitems"),
        submenu: productsSubmenu,
      },
      {
        path: getLocalizedPath("/blog"),
        label: t("mast.journal"),
        ...(mediaSubmenu.length > 0 ? { submenu: mediaSubmenu } : {}),
      },
    ];

    return items;
  }, [t, getLocalizedPath, blogSubmenu, blogSubmenuHasMore]);

  const publicNavItems =
    headerMenu && headerMenu.length > 0 ? headerMenu : fallbackNavItems;

  const handleSearch = () => {
    if (searchQuery.trim()) {
      const cleanQuery = searchQuery.trim().replace(/\s+/g, " ");
      startNavigationProgress();
      router.push(
        getLocalizedPath(`/search/${encodeURIComponent(cleanQuery)}`),
      );
      setSearchQuery("");
      setDrawerOpen(false);
    }
  };

  return (
    <>
      <Box
        sx={{
          position: "fixed",
          top: navVisible ? 0 : "-100%",
          left: 0,
          right: 0,
          zIndex: 1200,
          transition: "top 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <LocaleSuggestBanner />
        <NavigationTopBar />
        <AppBar
          position="relative"
          className="zivo-storefrontsite-guiderail"
          sx={{ minWidth: "320px" }}
        >
          <Box
            sx={{
              maxWidth: "var(--zivo-holder-peak)",
              width: "100%",
              margin: "0 auto",
            }}
          >
            <Toolbar
              sx={{ px: { xs: 1, md: 3 }, minHeight: "68px !important" }}
            >
              <IconButton
                aria-label={t("mast.navlist")}
                onClick={() => setDrawerOpen(true)}
                sx={{
                  display: { xs: "block", md: "none" },
                  color: "var(--zivo-ink)",
                  "& .MuiSvgIcon-root": { transform: "translateY(4px)" },
                }}
              >
                <MenuIcon fontSize="large" />
              </IconButton>

              <Box
                className="zivo-storefrontsite-guide-utensils"
                sx={{ display: { xs: "none", md: "flex" }, flex: 1 }}
              >
                <NavSearch
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  handleSearch={handleSearch}
                />
                <LanguageSwitcher size="small" />
              </Box>

              <Box
                sx={{
                  display: { xs: "none", md: "flex" },
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Link
                  href={getLocalizedPath("")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    textDecoration: "none",
                  }}
                >
                  {logoSrc ? (
                    <Image
                      key={logoSrc}
                      src={logoSrc}
                      alt={siteName}
                      width={0}
                      height={0}
                      sizes="200px"
                      className="zivo-storefrontsite-guide-markimg"
                      style={{ width: "auto" }}
                      priority
                    />
                  ) : (
                    <span className="zivo-shop-titletext-markimg">
                      {siteName}
                    </span>
                  )}
                </Link>
              </Box>

              <Box
                sx={{
                  display: { xs: "flex", md: "none" },
                  position: "absolute",
                  left: "50%",
                  transform: "translateX(-50%)",
                }}
              >
                <Link
                  href={getLocalizedPath("")}
                  style={{ display: "flex", alignItems: "center" }}
                >
                  {logoSrc ? (
                    <Image
                      key={logoSrc}
                      src={logoSrc}
                      alt={siteName}
                      width={0}
                      height={0}
                      sizes="120px"
                      className="zivo-storefrontsite-guide-markimg zivo-storefrontsite-guide-markimg--phoneui"
                      style={{ width: "auto" }}
                      priority
                    />
                  ) : (
                    <span className="zivo-shop-titletext-markimg">
                      {siteName}
                    </span>
                  )}
                </Link>
              </Box>

              <Box
                sx={{
                  display: { xs: "none", md: "flex" },
                  flex: 1,
                  justifyContent: "flex-end",
                }}
              >
                <NavIcons
                  authStatus={authStatus}
                  getLocalizedPath={getLocalizedPath}
                  cartOpen={cartDrawerOpen}
                  onOpenCart={() => setCartDrawerOpen(true)}
                  setProfileMenuAnchor={setProfileMenuAnchor}
                  hideLanguageSwitcher
                />
              </Box>

              <Box sx={{ display: { xs: "flex", md: "none" }, ml: "auto" }}>
                <NavIcons
                  authStatus={authStatus}
                  getLocalizedPath={getLocalizedPath}
                  cartOpen={cartDrawerOpen}
                  onOpenCart={() => setCartDrawerOpen(true)}
                  setProfileMenuAnchor={setProfileMenuAnchor}
                  hideLanguageSwitcher
                />
              </Box>
            </Toolbar>
            <Box
              className="zivo-storefrontsite-guide-navlist-rank"
              sx={{ display: { xs: "none", md: "flex" } }}
            >
              <DesktopNav
                publicNavItems={publicNavItems}
                openMenu={openMenu}
                setOpenMenu={setOpenMenu}
              />
            </Box>
          </Box>
        </AppBar>
      </Box>

      <MobileDrawer
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        publicNavItems={publicNavItems}
        authStatus={authStatus}
        drawerSubmenu={drawerSubmenu}
        setDrawerSubmenu={setDrawerSubmenu}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        handleSearch={handleSearch}
      />
      <CartPreviewDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
      />
      <ProfileMenu
        profileMenuAnchor={profileMenuAnchor}
        setProfileMenuAnchor={setProfileMenuAnchor}
        authStatus={authStatus}
        email={email}
        getLocalizedPath={getLocalizedPath}
      />
    </>
  );
}
