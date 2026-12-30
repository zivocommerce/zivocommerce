import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { readRuntimeSecret } from "@/lib/config/runtimeSecrets.server";
import { PAYMENT_CONFIG_KEYS as keys } from "@/config/paymentProviders";
import {
  mergeTurnstilePublicConfig,
  TURNSTILE_PUBLIC_CONFIG_KEYS,
} from "@/config/turnstile";

// Explicit allowlist: never serialize payment runtime objects or secret maps.
export async function GET(request: Request) {
  const provider = new URL(request.url).searchParams.get("provider");
  const headers = { "Cache-Control": "no-store" };
  if (provider === "paypal") {
    const values = await fetchPublicConfig([
      keys.paypalMode,
      keys.paypalTestClientId,
      keys.paypalLiveClientId,
    ]);
    const live = values[keys.paypalMode] === "live";
    const clientId =
      readRuntimeSecret(live ? "paypalLiveClientId" : "paypalTestClientId") ??
      values[live ? keys.paypalLiveClientId : keys.paypalTestClientId]?.trim();
    return Response.json({ live, clientId }, { headers });
  }
  if (provider === "turnstile") {
    const config = mergeTurnstilePublicConfig(
      await fetchPublicConfig(TURNSTILE_PUBLIC_CONFIG_KEYS),
    );
    return Response.json(
      {
        enabled: config.enabled,
        siteKey: readRuntimeSecret("turnstileSiteKey") ?? config.siteKey,
      },
      { headers },
    );
  }
  return new Response(null, { status: 400 });
}
