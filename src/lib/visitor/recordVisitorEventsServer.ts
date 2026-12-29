import { NextRequest } from "next/server";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

export function getClientIp(request: NextRequest): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? undefined;
}

export async function invokeRecordVisitorEvents(
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean; error?: string }> {
  const client = createClientFromEnv();
  const { error } = await client.rpc("record_visitor_activity", {
    activity: payload,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
