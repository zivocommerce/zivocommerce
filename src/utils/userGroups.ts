import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export async function fetchReferralProgramAccess(): Promise<boolean> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "is_storefront_affiliate",
  );
  return !error && data === true;
}
