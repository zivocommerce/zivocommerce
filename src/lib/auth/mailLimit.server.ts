import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

export function storefrontService() {
  return createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}

export function mailIP(headers: Headers) {
  // CloudFront appends the connecting address. Never trust a client-supplied prefix.
  const chain = headers.get("x-forwarded-for")?.split(",") ?? [];
  const hops = Number(process.env.STOREFRONT_TRUSTED_PROXY_HOPS ?? 1);
  const ip =
    Number.isSafeInteger(hops) && hops > 0
      ? chain.at(-hops)?.trim()
      : undefined;
  if (!ip || !isIP(ip)) return "unknown";
  return isIP(ip) === 6 ? new URL("http://[" + ip + "]").hostname : ip;
}

export async function reserveMail(
  service: ReturnType<typeof storefrontService>,
  request: Request,
  bucket: "auth" | "guest",
  email: string,
) {
  const digest = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const { data, error } = await service.rpc("reserve_mail_attempt", {
    bucket,
    ip_digest: digest(mailIP(request.headers)),
    recipient_digest: digest(
      email
        .trim()
        .toLowerCase()
        .replace(/\+[^@]*@/, "@"),
    ),
  });
  if (error || typeof data !== "number")
    throw new Error("Mail limit unavailable");
  return data;
}
export function validMailRequest(request: Request) {
  return (
    request.headers.get("content-type")?.split(";")[0].trim() ===
      "application/json" &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}
export function validRecipient(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}
