import { parseTurnstileEnabled } from "@/config/turnstile";
export const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const TURNSTILE_REJECTION_MESSAGE =
  "Verification failed. Please try again.";

type VerifyTurnstile = (secret: string, token: string) => Promise<boolean>;

export async function verifyTurnstileToken(
  secret: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const response = await fetchImpl(TURNSTILE_VERIFY_URL, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  });
  if (!response.ok) return false;
  const payload = (await response.json()) as {
    success?: unknown;
    action?: unknown;
  };
  return payload.success === true && payload.action === "guest_checkout";
}

/**
 * Switch off or missing: allow. Switch on: require a token that Cloudflare accepts.
 * A missing secret while the switch is on rejects the request.
 */
export async function enforceGuestTurnstile(input: {
  enabledRaw: string | undefined;
  secret: string | undefined;
  token: string | undefined;
  verify: VerifyTurnstile;
}): Promise<void> {
  if (!parseTurnstileEnabled(input.enabledRaw)) return;

  const secret = input.secret?.trim() ?? "";
  const token = input.token?.trim() ?? "";
  if (!secret || !token) {
    throw new Error(TURNSTILE_REJECTION_MESSAGE);
  }

  let accepted = false;
  try {
    accepted = await input.verify(secret, token);
  } catch {
    throw new Error(TURNSTILE_REJECTION_MESSAGE);
  }
  if (!accepted) {
    throw new Error(TURNSTILE_REJECTION_MESSAGE);
  }
}
