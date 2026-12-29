import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { fetchRuntimeSecretFlags } from "@/lib/config/runtimeSecretFlags";

export async function getGen3EmailSettings() {
  const [{ data, error }, flags] = await Promise.all([
    getGen3BrowserClient().rpc("get_gen3_email_settings"),
    fetchRuntimeSecretFlags(),
  ]);
  if (error) throw new Error(error.message, { cause: error });
  const payload = data as {
    values: Record<string, string>;
    passwordConfigured: boolean;
  };
  return {
    values: payload.values ?? {},
    passwordConfigured: flags.smtpPassword,
  };
}

export async function saveGen3EmailSettings(
  settings: { key: string; value: string }[],
) {
  if (settings.length === 0) return;
  const { error } = await getGen3BrowserClient().rpc(
    "save_gen3_email_settings",
    {
      settings: Object.fromEntries(
        settings.map(({ key, value }) => [key, value]),
      ),
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}
