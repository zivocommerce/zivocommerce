import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { readGen3RequestAdmin } from "@/lib/admin/gen3AdminAccess.server";
import { syncGen3Inbox } from "@/lib/email/gen3ImapSync.server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { access } = await readGen3RequestAdmin(request);
    if (access !== "admin") {
      return Response.json(
        { message: "Administrator required" },
        { status: access === "denied" ? 403 : 401 },
      );
    }
    const backend = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const result = await syncGen3Inbox(backend);
    if (result.status !== "synced") {
      return Response.json(
        { message: "IMAP is disabled or unconfigured" },
        { status: 409 },
      );
    }
    return Response.json(result);
  } catch {
    console.error("Gen 3 IMAP inbox sync failed");
    return Response.json({ message: "Could not sync inbox" }, { status: 502 });
  }
}
