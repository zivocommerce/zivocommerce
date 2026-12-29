/**
 * Public admin URL. The storefront country segment is not part of the path.
 * `storefrontLocale` stays in the signature so existing call sites keep working.
 *
 * Keep this module free of React hooks. Server Components import
 * `adminHref` directly; hooks live in `useAdminPaths.ts`.
 */
export function adminHref(storefrontLocale: string, adminPath: string): string {
  void storefrontLocale;
  if (adminPath.startsWith("/admin")) return adminPath;
  return `/admin${adminPath.startsWith("/") ? adminPath : `/${adminPath}`}`;
}

/**
 * Browser `/admin/...` or the internal rewrite `/{locale}/admin/...`.
 * Comparisons and breadcrumbs use the public path.
 */
/** Public `/admin/...` and the internal rewrite `/{locale}/admin/...`. */
export function isAdminPath(pathname: string): boolean {
  return /^(?:\/[^/]+)?\/admin(?:\/|$)/.test(pathname);
}

export function publicAdminPathname(
  pathname: string,
  siteLocale: string,
): string {
  if (pathname === `/${siteLocale}`) return "/";
  if (siteLocale && pathname.startsWith(`/${siteLocale}/`)) {
    return pathname.slice(siteLocale.length + 1) || "/";
  }
  return pathname;
}
