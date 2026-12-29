#!/usr/bin/env node
/**
 * Layered route smoke — the cheap stand-in for “click around the shop”.
 *
 * Static (no server; also in `npm test`):
 *   advertised admin hrefs have page.tsx; /admin is not wired through next-intl Link
 *
 * Live (needs `npm run dev`):
 *   --http   GET every static App Router path on a real locale
 *   --crawl  follow in-page links + sitemap.xml (live products/posts, not just files)
 *
 *   node scripts/dev/smoke-routes.mjs
 *   node scripts/dev/smoke-routes.mjs --http --crawl
 *   node scripts/dev/smoke-routes.mjs --http --crawl --all-locales
 *   node scripts/dev/smoke-routes.mjs --http --crawl --max=300
 *   BASE_URL=http://127.0.0.1:3000 node scripts/dev/smoke-routes.mjs --http --crawl
 */

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { collectRouteInventory } from "./lib/appRouteInventory.mjs";
import {
  OK_STATUSES,
  crawlSite,
  ensureReachable,
  parseArgValue,
  parseSitemapLocs,
  probe,
  remapLocToBase,
} from "./lib/smokeHttp.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2);
const args = new Set(argv);
const HTTP = args.has("--http");
const CRAWL = args.has("--crawl");
const ALL_LOCALES = args.has("--all-locales");
const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(
  /\/$/,
  "",
);
const MAX_PAGES = Number(parseArgValue(argv, "max", "150")) || 150;
const CONCURRENCY = Math.max(
  1,
  Number(parseArgValue(argv, "concurrency", "4")) || 4,
);

/** Match storefront `localizedPath` (default locale unprefixed). */
function localizedUrl(baseUrl, locale, defaultLocale, path = "/") {
  const suffix =
    path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  if (locale === defaultLocale) {
    return `${baseUrl}${suffix || ""}` || baseUrl;
  }
  return `${baseUrl}/${locale}${suffix}`;
}

function formatDuration(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function shortUrl(url) {
  return url.startsWith(BASE_URL) ? url.slice(BASE_URL.length) || "/" : url;
}

function logProbeProgress({ phase, done, total, startedAt, result, extra }) {
  const elapsed = formatDuration(Date.now() - startedAt);
  const loc = result.location ? ` → ${shortUrl(result.location)}` : "";
  const suffix = extra ? `  ${extra}` : "";
  console.log(
    `  [${phase} ${done}/${total}] ${result.status}  ${shortUrl(result.url)}${loc}  ${elapsed}${suffix}`,
  );
}

function printStatic(inventory) {
  const {
    advertisedAdmin,
    missingAdminPages,
    leaks,
    staticPages,
    locales,
    defaultLocale,
    adminUiLangsThatAreNotUrlLocales,
  } = inventory;

  console.log(`Storefront URL locales: ${locales.join(", ")}`);
  console.log(`Default locale: ${defaultLocale}`);
  console.log(
    `Admin UI langs that are not URL locales: ${adminUiLangsThatAreNotUrlLocales.join(", ") || "(none)"}`,
  );
  console.log(`Static App Router pages: ${staticPages.length}`);
  console.log(
    `Advertised admin links (nav + dashboard): ${advertisedAdmin.length}`,
  );

  if (missingAdminPages.length === 0) {
    console.log("✓ Every advertised admin link has a page.tsx");
  } else {
    console.log("✗ Advertised admin links with no page.tsx:");
    for (const route of missingAdminPages) console.log(`    ${route}`);
  }

  if (leaks.length === 0) {
    console.log(
      "✓ No next-intl Link/useRouter leaking /admin hrefs (URL locale vs admin UI lang)",
    );
  } else {
    console.log("✗ Admin files still routing /admin through @/i18n/routing:");
    for (const leak of leaks) {
      console.log(`    ${leak.file} [${leak.kind}] ${leak.detail}`);
    }
  }
}

function summarizeFailures(label, failures) {
  if (failures.length === 0) {
    console.log(`✓ ${label}: none`);
    return;
  }
  console.log(`✗ ${label} (${failures.length}):`);
  for (const failure of failures) {
    const loc = failure.location ? ` → ${failure.location}` : "";
    console.log(
      `    ${failure.status} ${failure.url}${loc}  ${failure.reason || ""}`,
    );
  }
}

function isExpectedGuestRedirect(pathname) {
  return (
    pathname.includes("/admin") ||
    /\/(login|logout|profile|orders|wishlist|checkout|cart|setup)(\/|$)/.test(
      pathname,
    )
  );
}

async function mapPool(items, limit, worker) {
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index], index);
    }
  }
  const n = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: n }, run));
}

async function runHttp(inventory) {
  const locales = ALL_LOCALES ? inventory.locales : [inventory.defaultLocale];
  const staticStorefront = inventory.staticPages.filter(
    (route) => route !== "/" && !route.startsWith("/admin"),
  );
  const staticAdmin = inventory.staticPages.filter(
    (route) => route === "/admin" || route.startsWith("/admin/"),
  );

  const jobs = [];
  for (const locale of locales) {
    for (const path of [
      "/",
      ...staticStorefront,
      ...staticAdmin,
      "/this-route-should-404",
    ]) {
      jobs.push({
        url: localizedUrl(
          BASE_URL,
          locale,
          inventory.defaultLocale,
          path,
        ),
        isSanity404: path === "/this-route-should-404",
      });
    }
  }
  // Prefixed default locale must 301 to the unprefixed URL.
  jobs.push({
    url: `${BASE_URL}/${inventory.defaultLocale}`,
    expectRedirectToUnprefixed: true,
  });
  for (const lang of inventory.adminUiLangsThatAreNotUrlLocales) {
    jobs.push({
      url: `${BASE_URL}/${lang}/admin`,
      isAdminUiLang: true,
    });
  }

  const total = jobs.length;
  const startedAt = Date.now();
  console.log("");
  console.log(`HTTP inventory against ${BASE_URL}`);
  console.log(`Locales: ${locales.join(", ")}`);
  console.log(
    `Requests: ${total}  concurrency: ${CONCURRENCY}  (Next.js dev compiles each URL on first hit; this is slow, not stuck)`,
  );

  const failures = [];
  let ok = 0;
  let completed = 0;

  await mapPool(jobs, CONCURRENCY, async (job) => {
    const result = await probe(job.url);
    completed += 1;
    logProbeProgress({
      phase: "http",
      done: completed,
      total,
      startedAt,
      result,
    });
    if (job.isSanity404) {
      // Disabled storefront locales redirect to the same path in the default locale.
      const fallback = new URL("/this-route-should-404", BASE_URL).href;
      const final =
        result.status === 308 && result.location && job.url !== fallback &&
        new URL(result.location, job.url).href === fallback
          ? await probe(fallback)
          : result;
      if (final.status === 404) ok += 1;
      else {
        failures.push({
          ...final,
          reason: `expected 404 for unknown path, got ${final.status}`,
        });
      }
      return;
    }
    if (job.isAdminUiLang) {
      if (result.status === 200) {
        failures.push({
          ...result,
          reason:
            "admin UI lang served as a storefront URL locale (dashboard 404 class)",
        });
      } else {
        ok += 1;
      }
      return;
    }
    if (job.expectRedirectToUnprefixed) {
      const redirected =
        result.status >= 300 &&
        result.status < 400 &&
        typeof result.location === "string" &&
        !result.location.includes(`/${inventory.defaultLocale}`);
      if (redirected) ok += 1;
      else {
        failures.push({
          ...result,
          reason: `expected 3xx to unprefixed URL for /${inventory.defaultLocale}, got ${result.status} location=${result.location}`,
        });
      }
      return;
    }
    if (OK_STATUSES.has(result.status)) ok += 1;
    else failures.push({ ...result, reason: `unexpected ${result.status}` });
  });

  console.log(
    `✓ ${ok}/${total} inventory requests behaved as expected (${formatDuration(Date.now() - startedAt)})`,
  );
  summarizeFailures("inventory unexpected responses", failures);
  return failures.length;
}

async function runCrawl(inventory) {
  const locales = ALL_LOCALES ? inventory.locales : [inventory.defaultLocale];
  const origin = new URL(BASE_URL).origin;
  const seeds = locales.map((locale) =>
    localizedUrl(BASE_URL, locale, inventory.defaultLocale, "/"),
  );

  let sitemapCount = 0;
  try {
    const sitemap = await probe(`${BASE_URL}/sitemap.xml`);
    if (sitemap.status === 200 && sitemap.body) {
      const locs = parseSitemapLocs(sitemap.body);
      for (const loc of locs) {
        try {
          const remapped = remapLocToBase(loc, BASE_URL);
          const first = new URL(remapped).pathname
            .split("/")
            .filter(Boolean)[0];
          const isDefaultUnprefixed =
            !first || !inventory.locales.includes(first);
          const matchesSeedLocales =
            (isDefaultUnprefixed &&
              locales.includes(inventory.defaultLocale)) ||
            (first && locales.includes(first));
          if (matchesSeedLocales && !seeds.includes(remapped)) {
            seeds.push(remapped);
            sitemapCount += 1;
          }
        } catch {
          // ignore malformed loc
        }
      }
    }
  } catch {
    console.log("! sitemap.xml not reachable; crawl starts from locale homes");
  }

  const startedAt = Date.now();
  console.log("");
  console.log(`Crawl against ${BASE_URL} (max ${MAX_PAGES} pages)`);
  console.log(`Locales: ${locales.join(", ")}`);
  console.log(
    `Seeds: ${seeds.length} (including ${sitemapCount} sitemap URLs); sequential, progress after each GET`,
  );

  const { results, visitedCount, truncated, remaining } = await crawlSite({
    origin,
    seeds,
    allowedLocales: locales,
    maxPages: MAX_PAGES,
    skipAdmin: true,
    onProgress: ({ done, maxPages, queued, ...result }) => {
      logProbeProgress({
        phase: "crawl",
        done,
        total: maxPages,
        startedAt,
        result,
        extra: `queue ${queued}`,
      });
    },
  });

  const failures = [];
  let ok = 0;
  for (const result of results) {
    const pathname = new URL(result.url).pathname;
    if (OK_STATUSES.has(result.status)) {
      ok += 1;
      continue;
    }
    if (result.status === 404 && isExpectedGuestRedirect(pathname)) {
      failures.push({ ...result, reason: "auth surface returned 404" });
      continue;
    }
    if (result.status === 404) {
      failures.push({ ...result, reason: "404" });
      continue;
    }
    failures.push({ ...result, reason: `unexpected ${result.status}` });
  }

  console.log(
    `✓ crawled ${visitedCount} URLs (${ok} ok, ${formatDuration(Date.now() - startedAt)})`,
  );
  if (truncated) {
    console.log(
      `! hit --max=${MAX_PAGES}; ${remaining} URLs left. Raise with --max=300 or --all-locales`,
    );
  }
  summarizeFailures("crawl unexpected responses", failures);
  return failures.length;
}

const inventory = collectRouteInventory(ROOT);
printStatic(inventory);

const staticFailed =
  inventory.missingAdminPages.length + inventory.leaks.length;
let liveFailed = 0;

if (HTTP || CRAWL) {
  console.log("");
  console.log(
    "Live pass: next dev compiles routes lazily. A quiet terminal means it is compiling, not frozen — each GET prints when it finishes.",
  );
  await ensureReachable(BASE_URL);
  if (HTTP) liveFailed += await runHttp(inventory);
  if (CRAWL) liveFailed += await runCrawl(inventory);
} else {
  console.log("");
  console.log(
    "Skip live pass. Use npm run smoke:http (inventory GET + link crawl) when next dev is running.",
  );
}

if (staticFailed + liveFailed > 0) {
  process.exit(1);
}

console.log("");
console.log("✅ Route smoke passed.");
