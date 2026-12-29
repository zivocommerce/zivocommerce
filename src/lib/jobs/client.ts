import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromEnv } from "@aws-sdk/credential-providers";
export type JobClient = ReturnType<typeof createClient>;
export function localBackend(endpoint: string) {
  const url = new URL(endpoint);
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.href !== url.origin + "/"
  )
    throw new Error("Expected a local Amplify endpoint");
  return createClient(url.origin, {
    local: true,
    awsCredentialsProvider: async () => {
      throw new Error("Local jobs cannot use AWS credentials");
    },
  });
}

export function cloudBackend() {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  if (!endpoint?.startsWith("https://"))
    throw new Error("Missing HTTPS backend URL");
  return createClient(endpoint, {
    local: false,
    awsCredentialsProvider: fromEnv(),
  });
}
