import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { authorizeGen3Job } from "@/lib/commerce/authorizeGen3Job.server";
import { expireGen3PendingOrders } from "@/lib/commerce/gen3Expiration.server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const denied = authorizeGen3Job(
    request,
    process.env.GEN3_EXPIRE_ORDERS_JOB_SECRET,
  );
  if (denied) return denied;

  try {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const { expired, failures, hasMore } =
      await expireGen3PendingOrders(client);
    if (failures.length) {
      console.error("Failed to expire Gen 3 orders", { orderIds: failures });
    }
    return Response.json(
      { expired, failed: failures.length, hasMore },
      { status: failures.length ? 502 : 200 },
    );
  } catch {
    console.error("Gen 3 order expiry job failed");
    return Response.json({ status: "unavailable" }, { status: 502 });
  }
}
