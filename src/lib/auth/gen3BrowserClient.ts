import { createClient } from "@aws-amplifygen3/backend-client-js";

let client: ReturnType<typeof createClient> | undefined;

export function getGen3BrowserClient() {
  if (client) return client;
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Gen 3 backend is not configured");
  client = createClient(url, key, { auth: { sessionStore: "cookie" } });
  return client;
}

export async function getGen3User() {
  const { data, error } = await getGen3BrowserClient().auth.getSession();
  if (error) throw error;
  return data.session?.user ?? null;
}
