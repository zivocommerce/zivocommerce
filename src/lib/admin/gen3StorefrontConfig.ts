import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import type { UpsertSystemConfigInput } from "./upsertSystemConfig";

export async function getGen3StorefrontConfig({ key }: { key: string }) {
  try {
    const values = await fetchPublicConfig([key]);
    const value = values[key];
    return { data: value === undefined ? null : { value }, errors: undefined };
  } catch (error) {
    return {
      data: null,
      errors: [
        { message: error instanceof Error ? error.message : String(error) },
      ],
    };
  }
}

export async function saveGen3StorefrontConfig({
  key,
  value,
}: UpsertSystemConfigInput) {
  const { error } = await getGen3BrowserClient().rpc("save_storefront_config", {
    config_key: key,
    config_value: value,
  });
  if (error) throw new Error(error.message, { cause: error });
}
