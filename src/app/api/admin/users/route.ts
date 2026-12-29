import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import {
  getGen3AuthenticatedServerClient,
  readGen3RequestAdmin,
} from "@/lib/admin/gen3AdminAccess.server";
import {
  GEN3_USER_PAGE_SIZE,
  type Gen3DirectoryUser,
  type DirectoryDetails,
  type ReferralStats,
  GROUP_ROLES,
} from "@/lib/admin/gen3UserDirectoryTypes";

export const runtime = "nodejs";

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

async function withUserAdmin(
  request: Request,
  handler: (
    auth: ReturnType<typeof createServerAdmin>,
    token: string,
  ) => Promise<Response>,
) {
  try {
    const { access, token } = await readGen3RequestAdmin(request);
    if (access !== "admin" || !token)
      return failure("Administrator required", access === "denied" ? 403 : 401);
    const endpoint = process.env.AMPLIFY_BACKEND_URL;
    if (!endpoint)
      return failure("Gen 3 authentication is not configured", 503);
    const auth = createServerAdmin({
      baseUrl: `${endpoint.replace(/\/$/, "")}/auth`,
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    });
    return await handler(auth, token);
  } catch (error) {
    console.error(
      "Gen 3 user management failed",
      error instanceof Error ? error.name : "backend error",
    );
    return failure("User management unavailable", 502);
  }
}

async function adminUserIds(
  token: string,
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await getGen3AuthenticatedServerClient(token).rpc(
    "get_storefront_admin_user_ids",
    { user_ids: ids },
  );
  if (error) throw error;
  if (!Array.isArray(data))
    throw new Error("Invalid administrator directory response");
  return new Set(data.map((row: { user_id: string }) => row.user_id));
}

export async function GET(request: Request) {
  return withUserAdmin(request, async (auth, token) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") ?? "0");
    const email = params.get("email")?.trim() ?? "";
    const offset = page * GEN3_USER_PAGE_SIZE;
    if (
      !Number.isSafeInteger(page) ||
      page < 0 ||
      offset > 2_147_483_647 ||
      email.length > 256
    ) {
      return failure("Invalid user search parameters", 400);
    }

    const { data, error } = await auth.listUsers({
      limit: GEN3_USER_PAGE_SIZE,
      offset,
      sortBy: "email",
      sortDirection: "asc",
      search: email
        ? { field: "email", operator: "contains", value: email }
        : undefined,
    });
    if (error) throw error;
    const ids = data.users.map(({ id }) => id);
    const { data: directory, error: directoryError } =
      await getGen3AuthenticatedServerClient(token).rpc(
        "user_directory_details",
        { user_ids: ids },
      );
    if (directoryError) throw directoryError;
    const { members, stats } = directory as {
      members: Record<string, DirectoryDetails>;
      stats: ReferralStats;
    };
    if (ids.some((id) => !members[id]))
      throw new Error("Incomplete user directory");
    const items: Gen3DirectoryUser[] = data.users.map((user) => ({
      profileOwner: user.id,
      email: user.email ?? "",
      userName: user.name ?? null,
      createdAt: user.createdAt ?? "",
      isEnabled: !user.banned,
      ...members[user.id],
      emailVerified: user.emailVerified ?? null,
    }));
    return Response.json(
      { items, total: data.total, stats },
      { headers: { "cache-control": "private, no-store" } },
    );
  });
}

async function beginAccountAudit(
  token: string,
  userId: string,
  action: string,
) {
  const actor = await getGen3AuthenticatedServerClient(token).rpc(
    "get_gen3_admin_actor",
  );
  if (actor.error || typeof actor.data !== "string") {
    throw actor.error ?? new Error("Invalid administrator identity");
  }
  const client = createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
  const { data, error } = await client.rpc("begin_gen3_account_audit", {
    actor: actor.data,
    target_user: userId,
    account_action: action,
  });
  if (error || typeof data !== "string")
    throw error ?? new Error("Invalid account audit ID");

  return async (outcome: "SUCCEEDED" | "FAILED") => {
    try {
      const result = await client.rpc("finish_gen3_account_audit", {
        audit_id: data,
        outcome,
      });
      if (result.error) throw result.error;
    } catch {
      console.error("Could not finalize Gen 3 account audit", data);
    }
  };
}

export async function POST(request: Request) {
  return withUserAdmin(request, async (auth, token) => {
    const body = await request.json().catch(() => null);
    const userId = body?.userId;
    const action = body?.action;
    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      userId.length > 256 ||
      !["enable", "disable", "delete", ...Object.values(GROUP_ROLES)].includes(
        action,
      )
    ) {
      return failure("Invalid account action", 400);
    }

    if (Object.values(GROUP_ROLES).includes(action)) {
      const { error } = await getGen3AuthenticatedServerClient(token).rpc(
        "set_storefront_role",
        { target_user: userId, next_role: action },
      );
      if (error) return failure(error.message, 400);
      return Response.json({ updated: true });
    }

    if ((await adminUserIds(token, [userId])).has(userId)) {
      return failure(
        "Administrator accounts cannot be changed from this screen",
        403,
      );
    }

    const finishAudit = await beginAccountAudit(token, userId, action);
    const result =
      action === "delete"
        ? await auth.deleteUser({ userId })
        : action === "disable"
          ? await auth.banUser({ userId })
          : await auth.unbanUser({ userId });
    // An unknown transport outcome leaves the durable audit entry pending.
    const status = result.error?.status;
    if (!result.error) await finishAudit("SUCCEEDED");
    else if (
      status !== undefined &&
      status >= 400 &&
      status < 500 &&
      status !== 408
    )
      await finishAudit("FAILED");
    if (result.error?.status === 404) return failure("User not found", 404);
    if (result.error?.status === 409)
      return failure("User still has dependent records", 409);
    if (result.error) throw result.error;
    return Response.json({ updated: true });
  });
}
