import {
  reserveMail,
  storefrontService,
  validMailRequest,
  validRecipient,
} from "@/lib/auth/mailLimit.server";
import {
  enforceGuestTurnstile,
  verifyTurnstileToken,
} from "@/lib/kit/turnstileGate";
import { readRuntimeSecret } from "@/lib/config/runtimeSecrets.server";

function fail(status: number, code: string, message?: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  if (!validMailRequest(request)) return fail(400, "INVALID");
  const body = await request.json().catch(() => null);
  if (
    !validRecipient(body?.guest) ||
    typeof body.request_id !== "string" ||
    !body.selected
  )
    return fail(400, "INVALID");
  try {
    const service = storefrontService();
    const settings = await service.rpc("guest_turnstile_settings");
    if (
      settings.error ||
      !settings.data ||
      typeof settings.data !== "object" ||
      !("enabled" in settings.data)
    )
      return fail(503, "UNAVAILABLE");
    const config = settings.data as {
      enabled: string | null;
    };
    try {
      await enforceGuestTurnstile({
        enabledRaw: config.enabled ?? undefined,
        secret: readRuntimeSecret("turnstileSecret") ?? undefined,
        token: typeof body.token === "string" ? body.token : undefined,
        verify: verifyTurnstileToken,
      });
    } catch {
      return fail(403, "TURNSTILE");
    }
    const wait = await reserveMail(service, request, "guest", body.guest);
    if (wait)
      return Response.json(
        { error: { code: "LIMIT", retryAfter: wait } },
        { status: 429, headers: { "Retry-After": String(wait) } },
      );
    const {
      request_id,
      guest,
      selected,
      requested_address,
      selected_options,
      expected_shipping_fee,
      requested_pickup_id,
      requested_pickup_contact,
      requested_coupon,
      referral_code,
      pay_method,
      billing_address,
    } = body;
    const { data, error } = await service.rpc("checkout_guest_cart", {
      request_id,
      guest,
      selected,
      requested_address,
      selected_options,
      expected_shipping_fee,
      requested_pickup_id,
      requested_pickup_contact,
      requested_coupon,
      referral_code,
      pay_method,
      billing_address,
    });
    if (error)
      return fail(
        400,
        error.code,
        error.code === "PT400" ? error.message : undefined,
      );
    return Response.json({ data });
  } catch {
    return fail(503, "UNAVAILABLE");
  }
}
