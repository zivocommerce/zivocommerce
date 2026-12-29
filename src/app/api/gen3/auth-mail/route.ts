import { isValidNewPassword } from "@/config/passwordPolicy";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { LOCALE_DEFINITIONS } from "@/lib/kit/localeConfig";
import { localizedPath } from "@/lib/kit/localizedPath";
import {
  reserveMail,
  storefrontService,
  validMailRequest,
  validRecipient,
} from "@/lib/auth/mailLimit.server";
import type { MailRequest } from "@/lib/auth/requestAuthMail";

function failure(status: number, code?: string, retryAfter?: number) {
  return Response.json(
    { code, retryAfter },
    {
      status: status >= 400 && status < 600 ? status : 502,
      headers: retryAfter ? { "Retry-After": String(retryAfter) } : {},
    },
  );
}

export async function POST(request: Request) {
  if (!validMailRequest(request)) return failure(400);
  const body: MailRequest = await request.json().catch(() => null);
  const locale = LOCALE_DEFINITIONS.find((l) => l.url === body?.locale);
  if (
    !locale ||
    !validRecipient(body.email) ||
    !["signup", "resend", "forgot"].includes(body.action)
  )
    return failure(400);
  const { action, email, password, callbackURL } = body;
  if (action === "signup" && !isValidNewPassword(password))
    return failure(400, "PASSWORD_POLICY");
  if (typeof callbackURL !== "string" || !URL.canParse(callbackURL))
    return failure(400);
  const url = new URL(callbackURL);
  // The Gen 3 trusted-origins check also applies to these URLs.
  if (
    url.origin !== request.headers.get("origin") ||
    url.username ||
    url.password ||
    url.pathname !==
      localizedPath(
        locale.url,
        action === "forgot" ? "/reset-password" : "/login",
      )
  )
    return failure(400);
  try {
    const service = storefrontService();
    const wait = await reserveMail(service, request, "auth", email);
    if (wait) return failure(429, "TOO_MANY_REQUESTS", wait);
    if (
      action !== "forgot" &&
      url.pathname === localizedPath(locale.url, "/login")
    ) {
      const { data, error } = await service.rpc("begin_verification_return", {
        address: email,
      });
      if (error || typeof data !== "string") return failure(503);
      url.searchParams.set("verification", data);
    }
    const { auth } = createClient(
      process.env.AMPLIFY_BACKEND_URL!,
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
      { auth: { locale: locale.lang, crossTabSync: false } },
    );
    const result =
      action === "signup"
        ? await auth.signUp.email({
            email,
            password: password!,
            callbackURL: url.href,
          })
        : action === "forgot"
          ? await auth.requestPasswordReset({ email, redirectTo: callbackURL })
          : await auth.resendVerificationEmail({
              email,
              callbackURL: url.href,
            });
    if (result.error)
      return failure(
        result.error.status ?? 502,
        result.error.code ?? undefined,
        result.error.retryAfter,
      );
    return Response.json({
      ok: true,
      signedUp: !!(
        result.data &&
        "session" in result.data &&
        result.data.session
      ),
    });
  } catch {
    return failure(503);
  }
}

export async function GET(request: Request) {
  const handle = new URL(request.url).searchParams.get("verification");
  if (!handle || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(handle))
    return failure(400);
  try {
    const { data, error } = await storefrontService().rpc(
      "check_verification_return",
      { handle },
    );
    if (error) return failure(503);
    return Response.json(
      { verified: data === true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return failure(503);
  }
}
