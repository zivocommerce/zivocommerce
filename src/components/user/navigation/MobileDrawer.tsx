"use client";

import { Link } from "@/i18n/routing";
import Image from "next/image";
import {
  Drawer,
  Box,
  List,
  ListItem,
  ListItemText,
  Collapse,
  IconButton,
} from "@mui/material";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import AccountCircleOutlined from "@mui/icons-material/AccountCircleOutlined";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import { localizedPath } from "@/i18n/localizedPath";
import { useLocale, useTranslations } from "next-intl";
import LanguageSwitcher from "../../common/LanguageSwitcher";
import NavBrandMark from "./NavBrandMark";
import { isExternalMenuHref } from "@/lib/navigation/headerMenu";
import { LOGIN_PATH, saveAuthRedirectPath } from "@/utils/requireAuth";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";

interface NavItem {
  path: string;
  label: string;
  submenu?: { path: string; label: string }[];
  brandMenu?: { path: string; label: string; logo: string | null }[];
  emptyLabel?: string;
}

interface MobileDrawerProps {
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  publicNavItems: NavItem[];
  authStatus: string;
  drawerSubmenu: string | null;
  setDrawerSubmenu: (path: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  handleSearch: () => void;
}

export default function MobileDrawer({
  drawerOpen,
  setDrawerOpen,
  publicNavItems,
  authStatus,
  drawerSubmenu,
  setDrawerSubmenu,
  searchQuery,
  setSearchQuery,
  handleSearch,
}: MobileDrawerProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings, locale);
  const logoSrc = resolveSiteAssetUrl(
    siteSettings.logoUrl,
    siteName,
    siteSettings.cacheVersion,
  );
  const accountLinks = [
    {
      path: "/profile/overview",
      label: t("base.ownMember"),
      Icon: AccountCircleOutlined,
    },
    { path: "/wishlist", label: t("base.ownSavelist"), Icon: FavoriteBorder },
  ];

  const openInNewTab = (path: string) =>
    isExternalMenuHref(path)
      ? { target: "_blank" as const, rel: "noopener noreferrer" }
      : {};

  return (
    <Drawer
      anchor="left"
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      container={() =>
        document.querySelector<HTMLElement>(".zivo-shell") ?? document.body
      }
      slotProps={{
        paper: { className: "zivo-phone-slideout" },
      }}
    >
      <Box className="zivo-phoneui-slideout-pane">
        <Box className="zivo-phoneui-slideout-shut">
          <Link
            href="/"
            className="zivo-phoneui-slideout-mark"
            onClick={() => setDrawerOpen(false)}
          >
            {logoSrc ? (
              <Image
                key={logoSrc}
                src={logoSrc}
                alt={siteName}
                width={0}
                height={0}
                sizes="96px"
                className="zivo-phoneui-slideout-markimg"
              />
            ) : (
              <span className="zivo-shop-titletext-markimg">{siteName}</span>
            )}
          </Link>
          <IconButton
            aria-label={t("shared.shut")}
            onClick={() => setDrawerOpen(false)}
            className="zivo-phoneui-slideout-shut-ctl"
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Box className="zivo-phoneui-slideout-core">
          <form
            className="zivo-phoneui-slideout-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
          >
            <IconButton type="submit" aria-label={t("shared.find")}>
              <SearchIcon fontSize="small" />
            </IconButton>
            <input
              type="search"
              enterKeyHint="search"
              aria-label={t("shared.find")}
              placeholder={t("find.typeinTerm")}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </form>
          <List component="nav">
            {publicNavItems.map((item) => {
              const expandable = Boolean(item.submenu || item.brandMenu);
              return (
                <Box key={item.path}>
                  <ListItem
                    component={expandable ? "button" : Link}
                    aria-expanded={
                      expandable ? drawerSubmenu === item.path : undefined
                    }
                    href={!expandable ? item.path : undefined}
                    {...(!expandable ? openInNewTab(item.path) : {})}
                    onClick={() => {
                      if (expandable) {
                        setDrawerSubmenu(
                          drawerSubmenu === item.path ? null : item.path,
                        );
                      } else {
                        setDrawerOpen(false);
                      }
                    }}
                    sx={{ cursor: "pointer" }}
                  >
                    <ListItemText primary={item.label} />
                    {expandable &&
                      (drawerSubmenu === item.path ? (
                        <ExpandLess />
                      ) : (
                        <ExpandMore />
                      ))}
                  </ListItem>
                  {item.submenu && (
                    <Collapse in={drawerSubmenu === item.path} timeout="auto">
                      <List component="div" disablePadding>
                        {item.submenu.map((subItem) => (
                          <ListItem
                            key={subItem.path}
                            component={Link}
                            href={subItem.path}
                            {...openInNewTab(subItem.path)}
                            onClick={() => setDrawerOpen(false)}
                            sx={{ pl: 4, cursor: "pointer" }}
                          >
                            <ListItemText primary={subItem.label} />
                          </ListItem>
                        ))}
                      </List>
                    </Collapse>
                  )}
                  {item.brandMenu && (
                    <Collapse in={drawerSubmenu === item.path} timeout="auto">
                      <List component="div" disablePadding>
                        {item.brandMenu.length === 0 ? (
                          <ListItem sx={{ pl: 4 }}>
                            <ListItemText primary={item.emptyLabel} />
                          </ListItem>
                        ) : (
                          item.brandMenu.map((subItem) => (
                            <ListItem
                              key={subItem.path}
                              component={Link}
                              href={subItem.path}
                              {...openInNewTab(subItem.path)}
                              onClick={() => setDrawerOpen(false)}
                              sx={{ pl: 4, cursor: "pointer" }}
                            >
                              <Box className="zivo-phoneui-slideout-maker">
                                <NavBrandMark
                                  name={subItem.label}
                                  logo={subItem.logo}
                                />
                                <ListItemText primary={subItem.label} />
                              </Box>
                            </ListItem>
                          ))
                        )}
                      </List>
                    </Collapse>
                  )}
                </Box>
              );
            })}
          </List>
          <Box className="zivo-phoneui-slideout-account">
            {accountLinks.map(({ path, label, Icon }) => (
              <Link
                key={path}
                href={authStatus === "unauthenticated" ? LOGIN_PATH : path}
                onClick={() => {
                  if (authStatus === "unauthenticated") {
                    saveAuthRedirectPath(localizedPath(locale, path));
                  }
                  setDrawerOpen(false);
                }}
              >
                <Icon aria-hidden="true" />
                {label}
              </Link>
            ))}
          </Box>
          <LanguageSwitcher variant="drawer" />
        </Box>
      </Box>
    </Drawer>
  );
}
