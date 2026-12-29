import {
  createServerAuth,
  type ServerAuthOptions,
  type SessionCookie,
} from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { cookies } from "next/headers";

export type Gen3AdminAccess = "admin" | "denied" | "signed-out";

async function persistSessionCookies(sessionCookies: SessionCookie[]) {
  try {
    const store = await cookies();
    for (const cookie of sessionCookies) {
      store.set(cookie.name, cookie.value, cookie.options);
    }
  } catch {
    // React Server Components cannot write cookies. Proxy persists them on the next request.
  }
}

export async function readGen3SessionToken(
  cookies: ServerAuthOptions["cookies"],
): Promise<string | null> {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!endpoint || !key)
    throw new Error("Gen 3 authentication is not configured");

  const auth = createServerAuth({
    baseUrl: `${endpoint.replace(/\/$/, "")}/auth`,
    publishableKey: key,
    cookies,
    setCookies: persistSessionCookies,
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
  });
  const { data, error } = await auth.getSession();
  if (error && error.status !== 401 && error.status !== 403) throw error;
  return data.session?.access_token ?? null;
}

export async function readGen3AdminAccess(
  cookies: ServerAuthOptions["cookies"],
): Promise<Gen3AdminAccess> {
  const token = await readGen3SessionToken(cookies);
  return token ? readGen3AdminTokenAccess(token) : "signed-out";
}

export async function readGen3RequestAdmin(request: Request): Promise<{
  access: Gen3AdminAccess;
  token: string | null;
}> {
  const token = await readGen3SessionToken(request);
  if (!token) return { access: "signed-out", token: null };
  return { access: await readGen3AdminTokenAccess(token), token };
}

export function getGen3AuthenticatedServerClient(token: string) {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!endpoint || !key)
    throw new Error("Gen 3 authentication is not configured");

  return createClient(endpoint, key, {
    webTokenProvider: () => token,
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

export async function readGen3AdminTokenAccess(
  token: string,
): Promise<Gen3AdminAccess> {
  const client = getGen3AuthenticatedServerClient(token);
  const result = await client.rpc("can_manage_catalog");
  if (result.status === 401) return "signed-out";
  if (result.status === 403) return "denied";
  if (result.error) throw result.error;
  return result.data === true ? "admin" : "denied";
}
