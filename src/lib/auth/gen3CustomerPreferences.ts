import { getGen3BrowserClient } from "./gen3BrowserClient";

export async function readGen3PreferredLanguage(
  userId: string,
): Promise<string | null> {
  const { data, error } = await getGen3BrowserClient()
    .from("customer_preferences")
    .select("preferred_language")
    .eq("owner_id", userId)
    .maybeSingle()
    .overrideTypes<{ preferred_language: string } | null, { merge: false }>();
  if (error) throw error;
  return data?.preferred_language ?? null;
}

export async function saveGen3PreferredLanguage(language: string) {
  const { error } = await getGen3BrowserClient()
    .from("customer_preferences")
    .upsert({ preferred_language: language }, { onConflict: "owner_id" });
  if (error) throw error;
}
