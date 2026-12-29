import {
  AdminApiAccessError,
  assertAdminApiAccess,
} from "@/lib/admin/assertAdminApiAccess";
import { runtimeSecretConfigured } from "@/lib/config/runtimeSecrets.server";

export const runtime = "nodejs";

export async function GET() {
  try {
    await assertAdminApiAccess();
  } catch (error) {
    if (error instanceof AdminApiAccessError) {
      return Response.json(
        { message: error.message },
        { status: error.status },
      );
    }
    throw error;
  }
  return Response.json(runtimeSecretConfigured());
}
