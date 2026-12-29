import { cookies } from "next/headers";
import { AdminApiAccessError } from "@/lib/admin/assertAdminApiAccess";
import {
  getGen3AuthenticatedServerClient,
  readGen3SessionToken,
} from "@/lib/admin/gen3AdminAccess.server";

export async function bumpStorefrontDataRevision(): Promise<string> {
  const token = await readGen3SessionToken(await cookies());
  if (!token) throw new AdminApiAccessError("Unauthorized", 401);
  const result = await getGen3AuthenticatedServerClient(token).rpc(
    "bump_storefront_revision",
  );
  if (result.status === 401) throw new AdminApiAccessError("Unauthorized", 401);
  if (result.status === 403) throw new AdminApiAccessError("Forbidden", 403);
  if (result.error) throw result.error;
  if (typeof result.data !== "string")
    throw new Error("Invalid storefront revision");
  return result.data;
}
