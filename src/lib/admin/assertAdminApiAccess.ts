import { cookies } from "next/headers";
import { readGen3AdminAccess } from "@/lib/admin/gen3AdminAccess.server";

export class AdminApiAccessError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Require a Gen 3 administrator session on the current request. */
export async function assertAdminApiAccess(): Promise<void> {
  const access = await readGen3AdminAccess(await cookies());
  if (access === "admin") return;
  if (access === "denied") {
    throw new AdminApiAccessError("Forbidden", 403);
  }
  throw new AdminApiAccessError("Unauthorized", 401);
}
