import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  fetchRuntimeSecretFlags,
  runtimeSecretsByConfigKey,
} from "@/lib/config/runtimeSecretFlags";

export type Gen3AdminConfig = {
  values: Record<string, string>;
  secrets: Record<string, boolean>;
};

export async function getGen3AdminConfig(
  keys?: string[],
): Promise<Gen3AdminConfig> {
  const [{ data, error }, flags] = await Promise.all([
    getGen3BrowserClient().rpc("get_gen3_admin_config", {
      requested_keys: keys ?? null,
    }),
    fetchRuntimeSecretFlags(),
  ]);
  if (error) throw new Error(error.message, { cause: error });
  const payload = data as Gen3AdminConfig;
  const secrets = runtimeSecretsByConfigKey(flags);
  // Keep existing installations usable until public identifiers are migrated.
  for (const key of Object.keys(secrets)) {
    if (payload.values[key]?.trim()) secrets[key] = true;
  }
  return {
    values: payload?.values ?? {},
    secrets: keys
      ? Object.fromEntries(
          keys
            .filter((key) => key in secrets)
            .map((key) => [key, secrets[key]]),
        )
      : secrets,
  };
}

export async function getGen3AdminConfigEntry(key: string) {
  const config = await getGen3AdminConfig([key]);
  if (key in config.secrets) {
    return {
      data: config.secrets[key] ? { value: "configured" } : null,
    };
  }
  const value = config.values[key];
  return { data: value === undefined ? null : { value } };
}

export async function saveGen3ConfigEntries(
  entries: { key: string; value: string }[],
) {
  if (entries.length === 0) return;
  const { error } = await getGen3BrowserClient().rpc(
    "save_gen3_config_entries",
    {
      settings: Object.fromEntries(
        entries.map(({ key, value }) => [key, value]),
      ),
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}
