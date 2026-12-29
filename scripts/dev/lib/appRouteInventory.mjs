/**
 * Shared App Router inventory for smoke checks (no Next runtime).
 * Used by scripts/dev/smoke-routes.mjs and Vitest.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

export const ADMIN_UI_LANGS = ["en", "zh"];

function walkFiles(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walkFiles(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

function toPosix(p) {
  return p.replaceAll("\\", "/");
}

/** `/admin/products` from `src/app/[locale]/admin/products/page.tsx`. */
export function pageFileToRoute(file, localeRoot) {
  const rel = toPosix(relative(localeRoot, dirname(file)));
  if (!rel || rel === ".") return "/";
  if (rel.includes("[...")) return null;
  const route = `/${rel}`
    .split("/")
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))
    .join("/");
  return route || "/";
}

export function isStaticRoute(route) {
  return Boolean(route) && !route.includes("[");
}

export function listLocalePageRoutes(root) {
  const localeRoot = join(root, "src/app/[locale]");
  const pages = [];
  for (const file of walkFiles(localeRoot)) {
    if (!/\/page\.tsx?$/.test(toPosix(file))) continue;
    const route = pageFileToRoute(file, localeRoot);
    if (route) pages.push(route);
  }
  pages.sort();
  return pages;
}

function advertisedAdminRoute(path) {
  if (path === "" || path === "/") return "/admin";
  if (path.startsWith("/admin")) return path;
  return `/admin${path.startsWith("/") ? path : `/${path}`}`;
}

function extractQuotedPaths(source, pattern) {
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

export function listAdvertisedAdminRoutes(root) {
  const layout = readFileSync(
    join(root, "src/components/admin/AdminLayout.tsx"),
    "utf8",
  );
  const navStart = layout.indexOf("const NAV:");
  const navEnd = layout.indexOf("const ALL_NAV_PATHS");
  if (navStart < 0 || navEnd < 0 || navEnd <= navStart) {
    throw new Error("Could not find NAV in AdminLayout.tsx");
  }
  const navBlock = layout.slice(navStart, navEnd);
  const navPaths = extractQuotedPaths(navBlock, /path:\s*"([^"]*)"/g);

  const aliasBlockStart = layout.indexOf("const NAV_PATH_ALIASES");
  const aliasPaths =
    aliasBlockStart >= 0
      ? extractQuotedPaths(
          layout.slice(aliasBlockStart, layout.indexOf("function pathMatches")),
          /"(\/[^"]+)"/g,
        )
      : [];

  const dashboard = readFileSync(
    join(root, "src/app/[locale]/admin/page.tsx"),
    "utf8",
  );
  const dashboardHrefs = extractQuotedPaths(
    dashboard,
    /href:\s*`(\/admin[^`]*)`/g,
  );
  const quickPaths = extractQuotedPaths(dashboard, /path:\s*"(\/[^"]+)"/g);

  const routes = new Set();
  for (const path of navPaths) routes.add(advertisedAdminRoute(path));
  for (const path of aliasPaths) routes.add(advertisedAdminRoute(path));
  for (const path of dashboardHrefs) routes.add(advertisedAdminRoute(path));
  for (const path of quickPaths) routes.add(advertisedAdminRoute(path));
  return [...routes].sort();
}

function stripAdminLinkJsx(source) {
  return source
    .replace(/<AdminLink\b[\s\S]*?<\/AdminLink>/g, "")
    .replace(/<AdminLink\b[^>]*\/>/g, "");
}

function importsI18nLink(source) {
  return /import\s*\{[^}]*\bLink\b[^}]*\}\s*from\s*["']@\/i18n\/routing["']/.test(
    source,
  );
}

function importsI18nRouter(source) {
  return /import\s*\{[^}]*\buseRouter\b[^}]*\}\s*from\s*["']@\/i18n\/routing["']/.test(
    source,
  );
}

export function findAdminI18nRoutingLeaks(root) {
  const dirs = [
    join(root, "src/app/[locale]/admin"),
    join(root, "src/components/admin"),
    join(root, "src/lib/admin"),
  ];
  const leaks = [];
  for (const dir of dirs) {
    for (const file of walkFiles(dir)) {
      if (!/\.(tsx|ts)$/.test(file) || file.endsWith(".test.ts")) continue;
      const source = readFileSync(file, "utf8");
      const rel = toPosix(relative(root, file));
      const stripped = stripAdminLinkJsx(source);
      if (importsI18nLink(source)) {
        const hrefs = [
          ...stripped.matchAll(/href=\{?[`'"](\/admin[^`'"]*)[`'"]/g),
        ].map((match) => match[1]);
        if (hrefs.length > 0) {
          leaks.push({
            file: rel,
            kind: "i18n-Link-admin-href",
            detail: hrefs.join(", "),
          });
        }
      }
      if (importsI18nRouter(source)) {
        const pushes = [
          ...source.matchAll(/(?:push|replace)\(\s*[`'"](\/admin[^`'"]*)/g),
        ].map((match) => match[1]);
        if (pushes.length > 0) {
          leaks.push({
            file: rel,
            kind: "i18n-router-admin-path",
            detail: pushes.join(", "),
          });
        }
      }
    }
  }
  return leaks;
}

export function readInstalledLocales(root) {
  const source = readFileSync(
    join(root, "src/lib/kit/localeConfig.ts"),
    "utf8",
  );
  const localesMatch = source.match(/INSTALLED_LOCALES\s*=\s*\[([^\]]+)\]/);
  const defaultLocale = source.match(
    /DEFAULT_URL_LOCALE\b[^=]*=\s*"([^"]+)"/,
  )?.[1];
  if (!localesMatch || !defaultLocale) {
    throw new Error("Could not parse locales from localeConfig.ts");
  }
  const locales = [...localesMatch[1].matchAll(/"([^"]+)"/g)].map(
    (match) => match[1],
  );
  return { locales, defaultLocale };
}

export function collectRouteInventory(root) {
  const pages = listLocalePageRoutes(root);
  const staticPages = pages.filter(isStaticRoute);
  const advertisedAdmin = listAdvertisedAdminRoutes(root);
  const pageSet = new Set(pages);
  const missingAdminPages = advertisedAdmin.filter(
    (route) => !pageSet.has(route),
  );
  const leaks = findAdminI18nRoutingLeaks(root);
  const { locales, defaultLocale } = readInstalledLocales(root);
  const adminUiLangsThatAreNotUrlLocales = ADMIN_UI_LANGS.filter(
    (lang) => !locales.includes(lang),
  );

  return {
    pages,
    staticPages,
    advertisedAdmin,
    missingAdminPages,
    leaks,
    locales,
    defaultLocale,
    adminUiLangsThatAreNotUrlLocales,
  };
}
