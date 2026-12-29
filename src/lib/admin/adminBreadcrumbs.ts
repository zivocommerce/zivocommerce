import { adminHref, publicAdminPathname } from "@/lib/admin/adminPaths";
export type AdminBreadcrumb = {
  label: string;
  path: string;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_ID_RE = /^[a-f0-9]{20,}$/i;

const LOCALE_SEGMENTS = new Set(["en", "zh", "ja", "ko", "cn", "jp", "kr"]);

/** Path-relative keys when the last segment name is reused under several parents. */
const PATH_LABEL_KEYS: Record<string, string> = {
  "blogs/categories": "breadcrumb.blogCategories",
  "brands/categories": "breadcrumb.brandCategories",
};

const ACTION_SEGMENTS = new Set(["add", "edit", "create", "send"]);

/** Hubs that are not sidebar rows but have a real (or redirect) page. */
const EXTRA_LINK_PATHS = ["/email"];

export function isAdminBreadcrumbDynamicSegment(segment: string): boolean {
  return (
    UUID_RE.test(segment) ||
    HEX_ID_RE.test(segment) ||
    LOCALE_SEGMENTS.has(segment)
  );
}

function labelKeyForTrail(trail: string[]): string {
  const joined = trail.join("/");
  return PATH_LABEL_KEYS[joined] ?? `breadcrumb.${trail[trail.length - 1]}`;
}

/**
 * Admin Home + labeled static segments. Skip ids/slugs/locales.
 * Intermediate crumbs are only kept when they match a sidebar (or hub) path
 * so we never link to `/admin/system` (no page).
 */

export function buildAdminBreadcrumbs(input: {
  pathname: string;
  siteLocale: string;
  navPaths: readonly string[];
  label: (key: string) => string | undefined;
}): AdminBreadcrumb[] {
  const { siteLocale, navPaths, label } = input;
  const pathname = publicAdminPathname(input.pathname, siteLocale);
  const base = adminHref(siteLocale, "/admin");
  const home: AdminBreadcrumb = {
    label: label("breadcrumb.home") || "Admin Home",
    path: base,
  };

  const relative = pathname.startsWith(base)
    ? pathname.slice(base.length)
    : pathname;
  const segments = relative.split("/").filter(Boolean);
  const linkable = new Set(
    [...navPaths, ...EXTRA_LINK_PATHS].filter((path) => path.length > 0),
  );

  let current = base;
  const trail: string[] = [];
  const labeled: AdminBreadcrumb[] = [];
  let skippedAfterLabeled = false;

  for (const segment of segments) {
    const lastLabeledSegment =
      labeled[labeled.length - 1]?.path.split("/").pop() || "";
    // add/edit/create/send are followed by ids or slugs, including ones that
    // collide with other breadcrumb keys (email, categories, add, …).
    if (ACTION_SEGMENTS.has(lastLabeledSegment)) {
      skippedAfterLabeled = true;
      continue;
    }
    if (isAdminBreadcrumbDynamicSegment(segment)) {
      skippedAfterLabeled = labeled.length > 0;
      continue;
    }
    trail.push(segment);
    const key = labelKeyForTrail(trail);
    const text = label(key);
    if (!text) {
      skippedAfterLabeled = labeled.length > 0;
      trail.pop();
      continue;
    }
    current += `/${segment}`;
    labeled.push({ label: text, path: current });
    skippedAfterLabeled = false;
  }

  const lastLabeled = labeled[labeled.length - 1];
  if (
    skippedAfterLabeled &&
    lastLabeled &&
    !ACTION_SEGMENTS.has(lastLabeled.path.split("/").pop() || "")
  ) {
    const detail = label("breadcrumb.detail");
    if (detail) {
      labeled.push({
        label: detail,
        path: pathname.startsWith("/admin")
          ? adminHref(siteLocale, pathname)
          : pathname,
      });
    }
  }

  const crumbs: AdminBreadcrumb[] = [home];
  labeled.forEach((crumb, index) => {
    const isLast = index === labeled.length - 1;
    const relativePath = crumb.path.slice(base.length) || "/";
    if (isLast || linkable.has(relativePath)) {
      crumbs.push(crumb);
    }
  });

  return crumbs;
}
