import { authorizeGen3Job } from "@/lib/commerce/authorizeGen3Job.server";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { deliverPendingEmail } from "@/lib/jobs/email";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const denied = authorizeGen3Job(
    request,
    process.env.GEN3_ORDER_EMAIL_JOB_SECRET,
  );
  if (denied) return denied;

  try {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const { status } = await deliverPendingEmail(
      client,
      { siteUrl: new URL(request.url).origin },
      1,
    );
    return Response.json(
      { status },
      {
        status:
          status === "smtp-unconfigured"
            ? 503
            : ["failed", "unconfirmed"].includes(status)
              ? 502
              : 200,
      },
    );
  } catch {
    console.error("Gen 3 order email job failed");
    return Response.json({ status: "unavailable" }, { status: 502 });
  }
}
