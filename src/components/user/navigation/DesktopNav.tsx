"use client";

import { Link, usePathname } from "@/i18n/routing";
import { Box } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import NavBrandMark from "./NavBrandMark";
import { isExternalMenuHref } from "@/lib/navigation/headerMenu";

interface NavBrandItem {
  path: string;
  label: string;
  logo: string | null;
}

interface NavItem {
  path: string;
  label: string;
  submenu?: { path: string; label: string }[];
  brandMenu?: NavBrandItem[];
  emptyLabel?: string;
}

interface DesktopNavProps {
  publicNavItems: NavItem[];
  openMenu: string | null;
  setOpenMenu: (path: string | null) => void;
}

export default function DesktopNav({
  publicNavItems,
  openMenu,
  setOpenMenu,
}: DesktopNavProps) {
  const pathname = usePathname();

  const openInNewTab = (path: string) =>
    isExternalMenuHref(path)
      ? { target: "_blank" as const, rel: "noopener noreferrer" }
      : {};

  const isActive = (path: string) => {
    if (isExternalMenuHref(path)) return false;
    if (path === "/") return pathname === "/";
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <Box
      sx={{
        display: { xs: "none", md: "flex" },
        alignItems: "center",
        justifyContent: "center",
        gap: 0.5,
        width: "100%",
      }}
    >
      {publicNavItems.map((item) =>
        item.brandMenu ? (
          <Box
            key={item.path}
            sx={{ position: "relative" }}
            onMouseEnter={() => setOpenMenu(item.path)}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <Box
              component={Link}
              href={item.path}
              {...openInNewTab(item.path)}
              className={
                isActive(item.path)
                  ? "zivo-storefrontsite-guide-anchor zivo-lit"
                  : "zivo-storefrontsite-guide-anchor"
              }
              sx={{ display: "flex", alignItems: "center", gap: 0.25 }}
            >
              {item.label}
              <KeyboardArrowDownIcon sx={{ fontSize: 16, opacity: 0.7 }} />
            </Box>
            <Box
              className="zivo-storefrontsite-guide-maker-navlist"
              sx={{ display: openMenu === item.path ? "block" : "none" }}
            >
              <Box className="zivo-storefrontsite-guide-maker-pane">
                {item.brandMenu.length === 0 ? (
                  <div className="zivo-storefrontsite-guide-maker-vacant">
                    {item.emptyLabel}
                  </div>
                ) : (
                  item.brandMenu.map((brand) => (
                    <Link
                      key={brand.path}
                      href={brand.path}
                      {...openInNewTab(brand.path)}
                      className="zivo-storefrontsite-guide-maker-anchor"
                    >
                      <NavBrandMark name={brand.label} logo={brand.logo} />
                      <span className="zivo-storefrontsite-guide-maker-titletext">
                        {brand.label}
                      </span>
                    </Link>
                  ))
                )}
              </Box>
            </Box>
          </Box>
        ) : item.submenu ? (
          <Box
            key={item.path}
            sx={{ position: "relative" }}
            onMouseEnter={() => setOpenMenu(item.path)}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <Box
              component={Link}
              href={item.path}
              {...openInNewTab(item.path)}
              className={
                isActive(item.path)
                  ? "zivo-storefrontsite-guide-anchor zivo-lit"
                  : "zivo-storefrontsite-guide-anchor"
              }
              sx={{ display: "flex", alignItems: "center", gap: 0.25 }}
            >
              {item.label}
              <KeyboardArrowDownIcon sx={{ fontSize: 16, opacity: 0.7 }} />
            </Box>
            <Box
              sx={{
                position: "absolute",
                top: "calc(100% + 12px)",
                left: 0,
                minWidth: 240,
                bgcolor: "#fff",
                boxShadow: "0 4px 16px rgba(42,31,20,0.15)",
                borderRadius: "4px",
                border: "1px solid var(--zivo-edge)",
                display: openMenu === item.path ? "block" : "none",
                zIndex: 1300,
                "&::before": {
                  content: '""',
                  position: "absolute",
                  top: -12,
                  left: 0,
                  right: 0,
                  height: 12,
                },
              }}
            >
              {item.submenu.map((sub) => (
                <Box
                  key={sub.path}
                  component={Link}
                  href={sub.path}
                  {...openInNewTab(sub.path)}
                  sx={{
                    display: "block",
                    padding: "10px 20px",
                    whiteSpace: "nowrap",
                    fontSize: "var(--zivo-glyph-rail-scale)",
                    color: "var(--zivo-ink)",
                    textDecoration: "none",
                    fontFamily: "var(--zivo-glyph-stack)",
                    "&:hover": {
                      bgcolor: "var(--zivo-fill-lane)",
                      color: "var(--zivo-tone-main)",
                    },
                    transition: "all 0.15s",
                  }}
                >
                  {sub.label}
                </Box>
              ))}
            </Box>
          </Box>
        ) : (
          <Box
            key={item.path}
            component={Link}
            href={item.path}
            {...openInNewTab(item.path)}
            className={
              isActive(item.path)
                ? "zivo-storefrontsite-guide-anchor zivo-lit"
                : "zivo-storefrontsite-guide-anchor"
            }
          >
            {item.label}
          </Box>
        ),
      )}
    </Box>
  );
}
