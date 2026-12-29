import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { authorizeGen3Job } from "@/lib/commerce/authorizeGen3Job.server";
import { runStats, storeZone } from "@/lib/jobs/stats";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const denied = authorizeGen3Job(
    request,
    process.env.GEN3_ANALYTICS_JOB_SECRET,
  );
  if (denied) return denied;
  try {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    return Response.json(await runStats(client, await storeZone(client)));
  } catch {
    return Response.json({ status: "unavailable" }, { status: 502 });
  }
}
