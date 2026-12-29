import { saveGen3ConfigEntries } from "./gen3AdminConfig";

export type UpsertSystemConfigInput = {
  key: string;
  value: string;
  description?: string;
  category?: string;
};

/** Writes public storefront keys and credential keys through one Gen 3 RPC. */
export async function upsertSystemConfig({
  key,
  value,
}: UpsertSystemConfigInput) {
  await saveGen3ConfigEntries([{ key, value }]);
}

export async function upsertSystemConfigsSequential(
  items: UpsertSystemConfigInput[],
) {
  await saveGen3ConfigEntries(items);
}
