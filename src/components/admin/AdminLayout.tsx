"use client";

import { DEFAULT_URL_LOCALE, localizedPath } from "@/i18n/localizedPath";

import { adminHref, publicAdminPathname } from "@/lib/admin/adminPaths";

import { useMemo, useState } from "react";
import Image from "next/image";
import adminBrand from "./admin-brand.png";
import { useRouter, usePathname, useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  Dashboard,
  People,
  Inventory2,
  Receipt,
  Newspaper,
  Settings,
  ChevronRight,
  Menu,
  Logout,
  Support,
  Language,
  LocalOffer,
  LocalShipping,
  CalendarToday,
  Insights,
  Palette,
} from "@mui/icons-material";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { formatAdminToday } from "@/lib/admin/formatAdminDate";
import {
  adminUiLangToStorefrontLocale,
  type AdminUiLang,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { buildAdminBreadcrumbs } from "@/lib/admin/adminBreadcrumbs";
import { useUnreadInboundEmails } from "@/hooks/useUnreadInboundEmails";
import { PRODUCT_NAME, PRODUCT_VERSION } from "@/config/product";
import AdminThemeProvider from "@/components/admin/AdminThemeProvider";
import AdminSessionGuard from "@/components/admin/AdminSessionGuard";
import StorefrontRefreshFailedNotice from "@/components/admin/StorefrontRefreshFailedNotice";
import { startNavigationProgress } from "@/utils/navigationProgress";
import "@/styles/backend/variables.css";
import "@/styles/backend/admin.css";

type NavChild = { labelKey: string; path: string; badgeKey?: "emailUnread" };
type NavGroup = {
  id: string;
  labelKey: string;
  icon: React.ElementType;
  children: NavChild[];
};
type NavItem = { labelKey: string; path: string; icon: React.ElementType };
type NavEntry = NavItem | NavGroup;

const isNavGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

const NAV: NavEntry[] = [
  { labelKey: "nav.dashboard", path: "", icon: Dashboard },
  {
    id: "users",
    labelKey: "nav.users",
    icon: People,
    children: [{ labelKey: "nav.usersList", path: "/users" }],
  },
  {
    id: "products",
    labelKey: "nav.products",
    icon: Inventory2,
    children: [
      { labelKey: "nav.productsList", path: "/products" },
      { labelKey: "nav.categories", path: "/categories" },
      { labelKey: "nav.brands", path: "/brands" },
      { labelKey: "nav.brandCategories", path: "/brands/categories" },
      { labelKey: "nav.tags", path: "/tags" },
    ],
  },
  {
    id: "orders",
    labelKey: "nav.orders",
    icon: Receipt,
    children: [
      { labelKey: "nav.ordersList", path: "/orders" },
      { labelKey: "nav.returns", path: "/returns" },
      { labelKey: "nav.referrals", path: "/referrals" },
    ],
  },
  {
    id: "marketing",
    labelKey: "nav.marketing",
    icon: LocalOffer,
    children: [
      { labelKey: "nav.promotions", path: "/promotions" },
      { labelKey: "nav.thresholds", path: "/promotions/thresholds" },
      { labelKey: "nav.coupons", path: "/coupons" },
    ],
  },
  {
    id: "blogs",
    labelKey: "nav.blogs",
    icon: Newspaper,
    children: [
      { labelKey: "nav.blogsList", path: "/blogs" },
      { labelKey: "nav.blogCategories", path: "/blogs/categories" },
      { labelKey: "nav.media", path: "/media" },
    ],
  },
  {
    id: "appearance",
    labelKey: "nav.appearance",
    icon: Palette,
    children: [
      { labelKey: "nav.menus", path: "/menus" },
      { labelKey: "nav.banners", path: "/banners" },
      { labelKey: "nav.layout", path: "/layout" },
      { labelKey: "nav.theme", path: "/system/theme" },
    ],
  },
  {
    id: "support",
    labelKey: "nav.support",
    icon: Support,
    children: [
      { labelKey: "nav.notifications", path: "/support/notifications" },
      { labelKey: "nav.tickets", path: "/support" },
      { labelKey: "nav.email", path: "/email", badgeKey: "emailUnread" },
    ],
  },
  {
    id: "delivery",
    labelKey: "nav.delivery",
    icon: LocalShipping,
    children: [
      { labelKey: "nav.shippingTemplates", path: "/shipping-templates" },
      { labelKey: "nav.pickupPoints", path: "/pickup-points" },
      { labelKey: "nav.shippingCountries", path: "/system/shipping-countries" },
    ],
  },
  {
    id: "promotion-analytics",
    labelKey: "nav.analytics",
    icon: Insights,
    children: [
      { labelKey: "nav.analyticsOverview", path: "/analytics" },
      { labelKey: "nav.sessions", path: "/analytics/sessions" },
      { labelKey: "nav.carts", path: "/analytics/carts" },
      { labelKey: "nav.wishlists", path: "/analytics/wishlists" },
    ],
  },
  {
    id: "system",
    labelKey: "nav.system",
    icon: Settings,
    children: [
      { labelKey: "nav.siteSettings", path: "/system/version" },
      { labelKey: "nav.paymentSettings", path: "/system/payment" },
      { labelKey: "nav.emailSettings", path: "/system/email-settings" },
      { labelKey: "nav.seoSettings", path: "/system/seo" },
      { labelKey: "nav.storeCommerce", path: "/system/store-commerce" },
      { labelKey: "nav.afterSales", path: "/system/after-sales" },
      { labelKey: "nav.storefrontLocales", path: "/system/languages" },
      { labelKey: "nav.thirdParty", path: "/system/third-party" },
      { labelKey: "nav.cookieConsent", path: "/system/cookie-consent" },
      { labelKey: "nav.auditLogs", path: "/system/audit-logs" },
      {
        labelKey: "nav.importOfficialData",
        path: "/system/import-official-data",
      },
    ],
  },
];

const ALL_NAV_PATHS = NAV.flatMap((entry) =>
  isNavGroup(entry) ? entry.children.map((child) => child.path) : [entry.path],
);

const NAV_PATH_ALIASES: Record<string, string[]> = {
  "/analytics/sessions": ["/analytics/events"],
};

function pathMatches(
  pathname: string,
  locale: string,
  path: string,
  exact = false,
) {
  const current = publicAdminPathname(pathname, locale);
  const href = adminHref(locale, `/admin${path}`);
  if (path === "") return current === href;
  if (exact) return current === href;
  return current === href || current.startsWith(`${href}/`);
}

function resolvesToNavPath(
  pathname: string,
  locale: string,
  path: string,
): boolean {
  const exact = path === "/analytics";
  if (pathMatches(pathname, locale, path, exact)) return true;
  return (NAV_PATH_ALIASES[path] ?? []).some((alias) =>
    pathMatches(pathname, locale, alias),
  );
}

function isActivePath(pathname: string, locale: string, path: string) {
  if (!resolvesToNavPath(pathname, locale, path)) return false;

  const href = adminHref(locale, `/admin${path}`);
  return !ALL_NAV_PATHS.some((other) => {
    if (other === path) return false;
    const otherHref = adminHref(locale, `/admin${other}`);
    if (otherHref.length <= href.length) return false;
    return resolvesToNavPath(pathname, locale, other);
  });
}

function groupIsActive(group: NavGroup, pathname: string, locale: string) {
  const current = publicAdminPathname(pathname, locale);
  const base = adminHref(locale, "/admin");
  return group.children.some((child) => {
    const href = `${base}${child.path}`;
    return current === href || current.startsWith(`${href}/`);
  });
}

export default function AdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminSessionGuard>
      <AdminShell>{children}</AdminShell>
    </AdminSessionGuard>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminUiLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : "zh";
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const siteLocale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const siteSettings = useSiteSettings();
  const { count: unreadEmailCount, countLabel: unreadEmailLabel } =
    useUnreadInboundEmails();

  const [mobileOpen, setMobileOpen] = useState(false);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    NAV.forEach((entry) => {
      if (isNavGroup(entry)) {
        initial[entry.id] = groupIsActive(entry, pathname, siteLocale);
      }
    });
    return initial;
  });

  const breadcrumbs = useMemo(() => {
    return buildAdminBreadcrumbs({
      pathname,
      siteLocale,
      navPaths: ALL_NAV_PATHS,
      label: (key) => (t.has(key as never) ? t(key as never) : undefined),
    });
  }, [pathname, siteLocale, t]);

  const today = useMemo(
    () => formatAdminToday(adminUiLang, siteSettings.timezone),
    [adminUiLang, siteSettings.timezone],
  );

  const navigateTo = (href: string) => {
    if (publicAdminPathname(pathname, siteLocale) !== href) {
      startNavigationProgress();
    }
    router.push(href);
  };

  const nav = (path: string) => {
    navigateTo(adminHref(siteLocale, `/admin${path}`));
    setMobileOpen(false);
  };

  const isActive = (path: string) => isActivePath(pathname, siteLocale, path);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const storefrontLocale = adminUiLangToStorefrontLocale(adminUiLang);

  const handleSignOut = async () => {
    try {
      const { error } = await getGen3BrowserClient().auth.signOut();
      if (error) throw error;
      window.location.replace(localizedPath(storefrontLocale, "/login"));
    } catch (error) {
      console.error("Admin sign-out failed", error);
    }
  };

  const renderNav = () => (
    <>
      {NAV.map((entry) => {
        if (!isNavGroup(entry)) {
          const Icon = entry.icon;
          return (
            <button
              key={entry.path || "dashboard"}
              type="button"
              className={`admin-nav-item${isActive(entry.path) ? " is-active" : ""}`}
              onClick={() => nav(entry.path)}
            >
              <span className="admin-nav-item-icon">
                <Icon sx={{ fontSize: 18 }} />
              </span>
              {t(entry.labelKey)}
            </button>
          );
        }

        const Icon = entry.icon;
        const open = openGroups[entry.id] ?? false;
        const groupUnread = entry.children.some(
          (child) => child.badgeKey === "emailUnread",
        )
          ? unreadEmailCount
          : 0;

        return (
          <div key={entry.id} className="admin-nav-section">
            <button
              type="button"
              className={`admin-nav-group-toggle${open ? " is-open" : ""}`}
              onClick={() => toggleGroup(entry.id)}
            >
              <span className="admin-nav-group-toggle-icon">
                <Icon sx={{ fontSize: 18 }} />
              </span>
              {t(entry.labelKey)}
              {groupUnread > 0 ? (
                <span className="admin-nav-badge">{unreadEmailLabel}</span>
              ) : null}
              <span className="admin-nav-group-toggle-chevron" aria-hidden>
                <ChevronRight sx={{ fontSize: 16 }} />
              </span>
            </button>
            <div className={`admin-nav-children${open ? " is-open" : ""}`}>
              <div className="admin-nav-children-inner">
                {entry.children.map((child) => {
                  const childBadge =
                    child.badgeKey === "emailUnread" && unreadEmailCount > 0
                      ? unreadEmailLabel
                      : "";
                  return (
                    <button
                      key={child.path}
                      type="button"
                      className={`admin-nav-item${isActive(child.path) ? " is-active" : ""}`}
                      onClick={() => nav(child.path)}
                    >
                      {t(child.labelKey)}
                      {childBadge ? (
                        <span className="admin-nav-badge">{childBadge}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );

  return (
    <AdminThemeProvider>
      <div className="admin-layout">
        <div
          className={`admin-sidebar-overlay${mobileOpen ? " is-visible" : ""}`}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        <aside className={`admin-sidebar${mobileOpen ? " is-open" : ""}`}>
          <div className="admin-sidebar-brand">
            <Image
              className="admin-sidebar-brand-mark"
              src={adminBrand}
              alt=""
              width={28}
              height={28}
              unoptimized
            />
            <div className="admin-sidebar-brand-text">
              <p className="admin-sidebar-brand-title">{siteSettings.name}</p>
            </div>
          </div>

          <nav className="admin-sidebar-nav" aria-label={t("shell.navAria")}>
            {renderNav()}
          </nav>

          <div className="admin-sidebar-footer">
            <p className="admin-sidebar-footer-note">{t("shell.footerNote")}</p>
            <p className="admin-sidebar-footer-product">
              {PRODUCT_NAME}{" "}
              <span className="admin-sidebar-footer-version">
                {t("shell.productVersion", { version: PRODUCT_VERSION })}
              </span>
            </p>
          </div>
        </aside>

        <div className="admin-shell">
          <header className="admin-topbar">
            <div className="admin-topbar-row">
              <button
                type="button"
                className="admin-topbar-menu-btn"
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={t("shell.openMenu")}
              >
                <Menu />
              </button>

              <nav
                className="admin-breadcrumbs"
                aria-label={t("shell.breadcrumbAria")}
              >
                {breadcrumbs.map((crumb, index) => {
                  const isCurrent = index === breadcrumbs.length - 1;
                  if (isCurrent) {
                    return (
                      <span
                        key={crumb.path}
                        className="admin-breadcrumb-item is-current"
                        aria-current="page"
                        title={crumb.label}
                      >
                        {crumb.label}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={crumb.path}
                      type="button"
                      className="admin-breadcrumb-item is-link"
                      title={crumb.label}
                      onClick={() => navigateTo(crumb.path)}
                    >
                      <span>{crumb.label}</span>
                    </button>
                  );
                })}
              </nav>

              <time
                className="admin-topbar-date"
                dateTime={today.dateTime}
                aria-label={t("shell.todayAria", { date: today.label })}
              >
                <CalendarToday sx={{ fontSize: 16 }} aria-hidden />
                <span className="admin-topbar-date-full">{today.label}</span>
                <span className="admin-topbar-date-short">
                  {today.shortLabel}
                </span>
              </time>

              <div className="admin-topbar-actions">
                <button
                  type="button"
                  className="admin-topbar-btn"
                  aria-label={t("shell.viewSite")}
                  onClick={() =>
                    navigateTo(localizedPath(storefrontLocale, "/"))
                  }
                >
                  <Language sx={{ fontSize: 18 }} />
                  <span className="admin-topbar-btn-label">
                    {t("shell.viewSite")}
                  </span>
                </button>
                <button
                  type="button"
                  className="admin-topbar-btn is-primary"
                  aria-label={t("shell.signOut")}
                  onClick={handleSignOut}
                >
                  <Logout sx={{ fontSize: 18 }} />
                  <span className="admin-topbar-btn-label">
                    {t("shell.signOut")}
                  </span>
                </button>
              </div>
            </div>
          </header>

          <main className="admin-main">
            <div className="admin-main-inner">{children}</div>
          </main>
          <StorefrontRefreshFailedNotice />
        </div>
      </div>
    </AdminThemeProvider>
  );
}
