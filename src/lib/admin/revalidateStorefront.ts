import type { StorefrontScope } from "@/lib/cache/tags";

/** Dispatched on window when the bump fails. StorefrontRefreshFailedNotice shows it. */
export const STOREFRONT_REFRESH_FAILED_EVENT = "storefront-refresh-failed";

function notifyRefreshFailed() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STOREFRONT_REFRESH_FAILED_EVENT));
  }
}

/** Bump the shared storefront data revision after an admin write. Scope stays on the request. */
export async function revalidateStorefront(
  scope: StorefrontScope,
  slug?: string,
): Promise<boolean> {
  try {
    const response = await fetch("/api/revalidate", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, slug }),
    });

    if (response.ok) return true;
    console.warn("Storefront revalidate failed:", await response.text());
  } catch (error) {
    console.warn("Storefront revalidate request failed:", error);
  }
  notifyRefreshFailed();
  return false;
}
