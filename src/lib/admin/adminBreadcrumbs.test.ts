import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site.config";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { buildAdminBreadcrumbs } from "./adminBreadcrumbs";

const otherLocale = siteConfig.locales.find(
  (locale) => locale !== DEFAULT_URL_LOCALE,
)!;

const NAV = [
  "",
  "/users",
  "/analytics",
  "/analytics/carts",
  "/products",
  "/categories",
  "/brands",
  "/brands/categories",
  "/tags",
  "/orders",
  "/returns",
  "/blogs",
  "/blogs/categories",
  "/support",
  "/support/notifications",
  "/email",
  "/promotions",
  "/promotions/thresholds",
  "/banners",
  "/layout",
  "/system/version",
  "/system/store-commerce",
  "/system/audit-logs",
  "/system/after-sales",
];

const LABELS: Record<string, string> = {
  "breadcrumb.home": "Admin Home",
  "breadcrumb.users": "Users",
  "breadcrumb.analytics": "Customer analytics",
  "breadcrumb.carts": "Carts",
  "breadcrumb.products": "Products",
  "breadcrumb.categories": "Product Categories",
  "breadcrumb.brands": "Brands",
  "breadcrumb.brandCategories": "Brand Categories",
  "breadcrumb.tags": "Tags",
  "breadcrumb.orders": "Orders",
  "breadcrumb.blogs": "Journal",
  "breadcrumb.blogCategories": "Journal categories",
  "breadcrumb.support": "Support",
  "breadcrumb.notifications": "Site Messages",
  "breadcrumb.promotions": "Product Discounts",
  "breadcrumb.thresholds": "Spend & Save",
  "breadcrumb.banners": "Carousel",
  "breadcrumb.layout": "Layout",
  "breadcrumb.system": "System",
  "breadcrumb.version": "Site Settings",
  "breadcrumb.store-commerce": "Currency & tax",
  "breadcrumb.after-sales": "After-sales",
  "breadcrumb.audit-logs": "Audit Logs",
  "breadcrumb.add": "Add",
  "breadcrumb.edit": "Edit",
  "breadcrumb.detail": "Details",
};

function crumbs(pathname: string) {
  return buildAdminBreadcrumbs({
    pathname,
    siteLocale: DEFAULT_URL_LOCALE,
    navPaths: NAV,
    label: (key) => LABELS[key],
  }).map((item) => `${item.label}|${item.path}`);
}

describe("buildAdminBreadcrumbs", () => {
  it("shows only Admin Home on the dashboard", () => {
    expect(crumbs("/admin")).toEqual(["Admin Home|/admin"]);
  });

  it("skips /system because that URL has no page", () => {
    expect(crumbs("/admin/system/audit-logs")).toEqual([
      "Admin Home|/admin",
      "Audit Logs|/admin/system/audit-logs",
    ]);
    expect(crumbs("/admin/system/store-commerce")).toEqual([
      "Admin Home|/admin",
      "Currency & tax|/admin/system/store-commerce",
    ]);
  });

  it("keeps the list page before Add / Edit and hides slugs", () => {
    expect(crumbs("/admin/products/add")).toEqual([
      "Admin Home|/admin",
      "Products|/admin/products",
      "Add|/admin/products/add",
    ]);
    expect(crumbs("/admin/products/edit/sample-product")).toEqual([
      "Admin Home|/admin",
      "Products|/admin/products",
      "Edit|/admin/products/edit",
    ]);
    expect(crumbs("/admin/products/edit/add")).toEqual([
      "Admin Home|/admin",
      "Products|/admin/products",
      "Edit|/admin/products/edit",
    ]);
    expect(crumbs("/admin/blogs/edit/categories/zh")).toEqual([
      "Admin Home|/admin",
      "Journal|/admin/blogs",
      "Edit|/admin/blogs/edit",
    ]);
  });

  it("uses distinct labels for product / blog / brand category paths", () => {
    expect(crumbs("/admin/categories")).toEqual([
      "Admin Home|/admin",
      "Product Categories|/admin/categories",
    ]);
    expect(crumbs("/admin/blogs/categories/add")).toEqual([
      "Admin Home|/admin",
      "Journal|/admin/blogs",
      "Journal categories|/admin/blogs/categories",
      "Add|/admin/blogs/categories/add",
    ]);
    expect(crumbs("/admin/brands/categories")).toEqual([
      "Admin Home|/admin",
      "Brands|/admin/brands",
      "Brand Categories|/admin/brands/categories",
    ]);
  });

  it("skips locale codes on blog edit URLs", () => {
    expect(crumbs("/admin/blogs/edit/about-us/zh")).toEqual([
      "Admin Home|/admin",
      "Journal|/admin/blogs",
      "Edit|/admin/blogs/edit",
    ]);
  });

  it("adds Details after a UUID on a list page", () => {
    expect(
      crumbs("/admin/orders/aa66d454-fcc3-85ba-0f56-4d4260294f57"),
    ).toEqual([
      "Admin Home|/admin",
      "Orders|/admin/orders",
      "Details|/admin/orders/aa66d454-fcc3-85ba-0f56-4d4260294f57",
    ]);
  });

  it("drops a locale prefix left by the internal rewrite", () => {
    const orderId = "aa66d454-fcc3-85ba-0f56-4d4260294f57";
    const items = buildAdminBreadcrumbs({
      pathname: `/${otherLocale}/admin/orders/${orderId}`,
      siteLocale: otherLocale,
      navPaths: NAV,
      label: (key) => LABELS[key],
    }).map((item) => `${item.label}|${item.path}`);
    expect(items).toEqual([
      "Admin Home|/admin",
      "Orders|/admin/orders",
      `Details|/admin/orders/${orderId}`,
    ]);
  });

  it("keeps nested sidebar pages as a trail", () => {
    expect(crumbs("/admin/analytics/carts")).toEqual([
      "Admin Home|/admin",
      "Customer analytics|/admin/analytics",
      "Carts|/admin/analytics/carts",
    ]);
  });
});
