import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";

function checkoutOrigin(value: string | undefined): URL | undefined {
  try {
    const url = new URL(value?.trim() ?? "");
    if (url.username || url.password) return;
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    return url;
  } catch {
    return;
  }
}

function checkoutPageUrl(origin: string): string {
  return new URL("/checkout", origin).href;
}

/**
 * The shopper's own checkout POST. Origin must match the request URL so a
 * cross-site caller cannot pick the return host.
 */
function browserShopOrigin(request: Request | undefined): string | undefined {
  if (!request) return;
  const target = checkoutOrigin(request.url);
  if (!target || target.protocol !== "https:") return;
  const origin = checkoutOrigin(request.headers.get("origin") ?? undefined);
  if (!origin || origin.origin !== target.origin) return;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site") return;
  return target.origin;
}

export async function checkoutReturnUrl(
  request?: Request,
): Promise<string | undefined> {
  const override = process.env.GEN3_CHECKOUT_RETURN_URL?.trim();
  if (override) return override;

  // Return to the shop the customer is paying on. Admin site.url can still
  // point at a domain that does not serve this deployment.
  const shop = browserShopOrigin(request);
  if (shop) return checkoutPageUrl(shop);

  try {
    const config = await fetchPublicConfig(["site.url"]);
    const site = checkoutOrigin(config["site.url"]);
    if (!site) return;
    return checkoutPageUrl(site.origin);
  } catch {
    // Stripe requires a return URL. PayPal's button flow can omit it.
    return undefined;
  }
}
