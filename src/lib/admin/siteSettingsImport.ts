import {
  SITE_CONFIG_KEYS,
  parseSiteLocalizedNames,
  serializeSiteLocalizedNames,
} from "@/config/siteSettings";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { isEnabledImportLanguage } from "@/lib/i18n/enabledImportLanguages";
import type { UpsertSystemConfigInput } from "./upsertSystemConfig";

export type SiteImportFields = {
  name?: string;
  url?: string;
  tagline?: string;
  names?: Record<string, string>;
  cacheVersion?: string;
};

type Assets = Partial<Record<"logo" | "logoWhite" | "favicon", string>>;

export async function buildSiteImportEntries(
  site: SiteImportFields = {},
  assets: Assets = {},
  allowedLanguages: ReadonlySet<string>,
  upload: (filename: string) => Promise<string>,
): Promise<UpsertSystemConfigInput[]> {
  const entries: UpsertSystemConfigInput[] = [];
  // Omitted keys are preserved by the settings RPC. Never persist build defaults.
  for (const field of ["name", "url", "tagline", "cacheVersion"] as const) {
    const raw = site[field]?.trim();
    const value = field === "url" ? raw?.replace(/\/+$/, "") : raw;
    if (value) entries.push({ key: SITE_CONFIG_KEYS[field], value });
  }

  const names = Object.entries(site.names ?? {}).filter(
    ([lang, name]) =>
      isEnabledImportLanguage(lang, allowedLanguages) && name.trim(),
  );
  if (names.length) {
    const key = SITE_CONFIG_KEYS.names;
    const stored = await fetchPublicConfig([key]);
    const merged = {
      ...parseSiteLocalizedNames(stored[key]),
      ...Object.fromEntries(names),
    };
    entries.push({ key, value: serializeSiteLocalizedNames(merged) });
  }

  for (const asset of ["logo", "logoWhite", "favicon"] as const) {
    const filename = assets[asset]?.trim();
    if (filename) {
      entries.push({
        key: SITE_CONFIG_KEYS[`${asset}Url`],
        value: await upload(filename),
      });
    }
  }
  return entries;
}
