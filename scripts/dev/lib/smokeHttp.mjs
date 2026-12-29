/**
 * Live HTML / sitemap crawl helpers for scripts/dev/smoke-routes.mjs.
 */

const SKIP_PATH_EXT =
  /\.(?:png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|txt|xml)$/i;

export const OK_STATUSES = new Set([200, 204, 301, 302, 303, 307, 308]);

export function parseArgValue(argv, name, fallback) {
  const prefix = `--${name}=`;
  const found = argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

export function extractHrefs(html) {
  const hrefs = [];
  const pattern = /href\s*=\s*(["'])(.*?)\1/gi;
  let match;
  while ((match = pattern.exec(html))) {
    hrefs.push(match[2]);
  }
  return hrefs;
}

export function parseSitemapLocs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((match) =>
    match[1].trim(),
  );
}

/** Sitemap locs use the public site URL; remap onto the smoke BASE_URL origin. */
export function remapLocToBase(loc, baseUrl) {
  const remote = new URL(loc);
  const base = new URL(baseUrl);
  return `${base.origin}${remote.pathname}${remote.search}`;
}

export function normalizeCrawlUrl(href, pageUrl, origin) {
  if (!href) return null;
  const trimmed = href.trim();
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("javascript:")
  ) {
    return null;
  }
  let url;
  try {
    url = new URL(trimmed, pageUrl);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  url.hash = "";
  if (SKIP_PATH_EXT.test(url.pathname)) return null;
  if (url.pathname.startsWith("/_next/")) return null;
  if (url.pathname.startsWith("/api/")) return null;
  return url.href;
}

/**
 * Return the URL locale prefix when the first segment is an installed locale.
 * Unprefixed default-locale paths (e.g. `/products`) return null.
 */
export function localeOfPath(pathname, installedLocales) {
  const segment = pathname.split("/").filter(Boolean)[0];
  if (!segment) return null;
  if (Array.isArray(installedLocales) || installedLocales instanceof Set) {
    const set =
      installedLocales instanceof Set
        ? installedLocales
        : new Set(installedLocales);
    return set.has(segment) ? segment : null;
  }
  return segment;
}

export async function probe(url) {
  const response = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: { Accept: "text/html,application/xml;q=0.9,*/*;q=0.8" },
  });
  const location = response.headers.get("location");
  let body = "";
  if (response.status === 200) {
    body = await response.text();
  }
  return { url, status: response.status, location, body };
}

export async function ensureReachable(baseUrl) {
  try {
    await fetch(baseUrl, { method: "GET", redirect: "manual" });
  } catch (err) {
    throw new Error(
      `Cannot reach ${baseUrl} (${err.cause?.code || err.message}). Start the app with npm run dev first.`,
    );
  }
}

/**
 * BFS follow of in-page hrefs, staying on allowed URL locales.
 */
export async function crawlSite({
  origin,
  seeds,
  allowedLocales,
  maxPages,
  skipAdmin = true,
  onProgress,
}) {
  const allowed = new Set(allowedLocales);
  const queue = [...seeds];
  const visited = new Set();
  const results = [];
  let probed = 0;

  while (queue.length > 0 && visited.size < maxPages) {
    const url = queue.shift();
    if (!url || visited.has(url)) continue;
    visited.add(url);

    const pathname = new URL(url).pathname;
    const locale = localeOfPath(pathname, allowed);
    if (locale && !allowed.has(locale)) continue;
    if (
      skipAdmin &&
      (pathname.includes("/admin/") || /\/admin$/.test(pathname))
    ) {
      continue;
    }

    const result = await probe(url);
    results.push(result);
    probed += 1;
    onProgress?.({
      done: probed,
      maxPages,
      queued: queue.length,
      ...result,
    });

    if (result.status !== 200 || !result.body) continue;
    for (const href of extractHrefs(result.body)) {
      const next = normalizeCrawlUrl(href, url, origin);
      if (!next || visited.has(next) || queue.includes(next)) continue;
      const nextPath = new URL(next).pathname;
      const nextLocale = localeOfPath(nextPath, allowed);
      if (nextLocale && !allowed.has(nextLocale)) continue;
      if (
        skipAdmin &&
        (nextPath.includes("/admin/") || /\/admin$/.test(nextPath))
      ) {
        continue;
      }
      queue.push(next);
    }
  }

  return {
    results,
    visitedCount: visited.size,
    truncated: queue.length > 0,
    remaining: queue.length,
  };
}
