import { fetchRuntimeSecretFlags } from "@/lib/config/runtimeSecretFlags";

export async function getGen3BlogApiTokenStatus(): Promise<boolean> {
  return (await fetchRuntimeSecretFlags()).blogApiToken;
}
