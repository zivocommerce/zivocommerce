import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import {
  isBootstrapEmailValid,
  isBootstrapPasswordPolicyValid,
  normalizeBootstrapEmail,
} from "@/config/adminBootstrap";
import {
  readSetupBootstrapSecret,
  setupBootstrapSecretMatches,
} from "@/lib/setup/bootstrapSecret.server";

export const runtime = "nodejs";

type SetupError =
  | "INVALID_EMAIL"
  | "PASSWORD_POLICY"
  | "INVALID_SETUP_SECRET"
  | "SETUP_SECRET_UNCONFIGURED"
  | "ALREADY_CLAIMED"
  | "USER_EXISTS"
  | "BOOTSTRAP_FAILED";

function rejected(error: SetupError, status: number) {
  return Response.json({ error }, { status });
}

function authFailure(
  error: { code?: string; message?: string } | null,
): SetupError {
  const text = `${error?.code ?? ""} ${error?.message ?? ""}`.toUpperCase();
  if (text.includes("ALREADY") || text.includes("EXISTS")) return "USER_EXISTS";
  return "BOOTSTRAP_FAILED";
}

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown; secret?: unknown };
  try {
    body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      secret?: unknown;
    };
  } catch {
    return rejected("BOOTSTRAP_FAILED", 400);
  }

  const email = normalizeBootstrapEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");
  const providedSecret = String(body.secret ?? "").trim();
  if (!isBootstrapEmailValid(email)) return rejected("INVALID_EMAIL", 400);
  if (!isBootstrapPasswordPolicyValid(password)) {
    return rejected("PASSWORD_POLICY", 400);
  }

  const expectedSecret = readSetupBootstrapSecret();
  if (!expectedSecret) return rejected("SETUP_SECRET_UNCONFIGURED", 503);
  if (
    !providedSecret ||
    !setupBootstrapSecretMatches(providedSecret, expectedSecret)
  ) {
    return rejected("INVALID_SETUP_SECRET", 401);
  }

  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  if (!endpoint) return rejected("BOOTSTRAP_FAILED", 503);

  const service = createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
  const open = await service.rpc("first_catalog_admin_available");
  if (open.error || open.data !== true) return rejected("ALREADY_CLAIMED", 409);

  const auth = createServerAdmin({
    baseUrl: `${endpoint.replace(/\/$/, "")}/auth`,
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
  });
  const created = await auth.createUser({
    email,
    password,
    name: email.split("@")[0]?.slice(0, 64) || "Administrator",
    data: { emailVerified: true },
  });
  const userId = created.data.user?.id;
  if (created.error || !userId)
    return rejected(authFailure(created.error), 400);

  const granted = await service.rpc("grant_first_catalog_admin", {
    target_user: userId,
  });
  if (granted.error || granted.data !== "claimed") {
    await auth.deleteUser({ userId });
    return rejected(
      granted.data === "taken" ? "ALREADY_CLAIMED" : "BOOTSTRAP_FAILED",
      granted.data === "taken" ? 409 : 502,
    );
  }

  return Response.json({ ok: true });
}
