import { type SiteSettings } from "@/config/siteSettings";

export type SiteSetupWarningId = "siteUrl" | "customerEmail";

export type SiteSetupWarning = {
  id: SiteSetupWarningId;
};

/** Admin page that can clear each setup warning. */
export const SITE_SETUP_WARNING_HREFS: Record<SiteSetupWarningId, string> = {
  siteUrl: "/admin/system/version",
  customerEmail: "/admin/system/email-settings",
};

export function siteSetupWarningHref(id: SiteSetupWarningId): string {
  return SITE_SETUP_WARNING_HREFS[id];
}

export type SiteSetupWarningContext = {
  /** Hostname of the admin tab, e.g. `window.location.hostname`. */
  currentHost?: string | null;
};

/** Generic placeholders — never a real public store. */
export const GENERIC_PLACEHOLDER_HOSTS = new Set([
  "your-domain.com",
  "www.your-domain.com",
  "example.com",
  "www.example.com",
]);

/**
 * Demo hosts. Accepted when the admin tab is already on that host.
 * Still a warning when a new store keeps pointing at them.
 */
export const VENDOR_DEMO_HOSTS = new Set([
  "live.zivocommerce.example",
  "demo.zivocommerce.example",
]);

export function normalizeSiteUrl(url: string): string {
  return url.trim().replace(/\/$/, "");
}

export function siteUrlHost(url: string): string | null {
  const trimmed = normalizeSiteUrl(url);
  if (!trimmed) return null;
  try {
    return new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`)
      .hostname;
  } catch {
    return null;
  }
}

function normalizeHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, "");
}

export function isLikelySandboxHost(host: string): boolean {
  const h = normalizeHost(host);
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h.endsWith(".amplifyapp.com") ||
    h.endsWith(".cloudfront.net")
  );
}

function hostsMatch(a: string, b: string): boolean {
  return normalizeHost(a) === normalizeHost(b);
}

/**
 * True when the configured store URL is still a leftover demo/placeholder
 * for this admin host. The same host as the open admin tab is accepted.
 */
export function isDemoOrPlaceholderSiteUrl(
  url: string,
  currentHost?: string | null,
): boolean {
  const host = siteUrlHost(url);
  if (!host) return true;
  const h = normalizeHost(host);

  if (currentHost && hostsMatch(h, currentHost)) {
    return false;
  }

  if (GENERIC_PLACEHOLDER_HOSTS.has(h) || h === "localhost") {
    return true;
  }

  if (VENDOR_DEMO_HOSTS.has(h)) {
    if (currentHost && isLikelySandboxHost(currentHost)) {
      return false;
    }
    return true;
  }

  return false;
}

export function isCustomerEmailConfigured(settings: {
  emailFromAddress: string;
  smtpHost: string;
}): boolean {
  return Boolean(settings.emailFromAddress.trim() && settings.smtpHost.trim());
}

/** Soft checks for Admin dashboard — never blocks storefront checkout. */
export function evaluateSiteSetupWarnings(
  settings: Pick<SiteSettings, "url"> &
    ({ emailReady: boolean } | { emailFromAddress: string; smtpHost: string }),
  context: SiteSetupWarningContext = {},
): SiteSetupWarning[] {
  const warnings: SiteSetupWarning[] = [];
  const url = normalizeSiteUrl(settings.url);
  const currentHost = context.currentHost ?? null;

  if (!url || isDemoOrPlaceholderSiteUrl(url, currentHost)) {
    warnings.push({ id: "siteUrl" });
  }

  if (
    !("emailReady" in settings
      ? settings.emailReady
      : isCustomerEmailConfigured(settings))
  ) {
    warnings.push({ id: "customerEmail" });
  }

  return warnings;
}
