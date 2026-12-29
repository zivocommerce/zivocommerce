import { SITE_CONFIG_KEYS } from "@/config/siteSettings";
import { getGen3AdminConfig } from "@/lib/admin/gen3AdminConfig";
import { getGen3EmailSettings } from "@/lib/admin/gen3EmailSettings";
import {
  evaluateSiteSetupWarnings,
  type SiteSetupWarning,
} from "@/lib/admin/siteSetupWarnings";

export type { SiteSetupWarning };

export async function fetchSiteSetupWarnings(
  currentHost?: string | null,
): Promise<SiteSetupWarning[]> {
  const [config, email] = await Promise.all([
    getGen3AdminConfig([SITE_CONFIG_KEYS.url]),
    getGen3EmailSettings(),
  ]);
  return evaluateSiteSetupWarnings(
    {
      url: config.values[SITE_CONFIG_KEYS.url]?.trim() ?? "",
      emailFromAddress: email.values["email.fromAddress"]?.trim() ?? "",
      smtpHost: email.values["email.smtpHost"]?.trim() ?? "",
    },
    { currentHost },
  );
}

export function hasSiteSetupWarnings(warnings: SiteSetupWarning[]): boolean {
  return warnings.length > 0;
}
