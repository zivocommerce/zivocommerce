import { saveGen3ConfigEntries } from "./gen3AdminConfig";
import type { UpsertSystemConfigInput } from "./upsertSystemConfig";
import { deleteAdminImages } from "@/lib/media/adminImageClient";
import { isManagedAdminImageKey } from "@/lib/media/adminImages";

// The RPC commits all public settings and advances the storefront revision once.
// Only pass fresh uploads from this operation. A lost response may hide a commit.
export async function saveSiteSettings(
  entries: UpsertSystemConfigInput[],
  uploads: string[] = [],
) {
  try {
    await saveGen3ConfigEntries(entries);
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    if (
      cause &&
      typeof cause === "object" &&
      "code" in cause &&
      (cause.code === "42501" || cause.code === "22023")
    ) {
      const unused = uploads.filter(
        (key) =>
          key.startsWith("zivo-gallery/storefrontsite/") &&
          isManagedAdminImageKey(key),
      );
      if (unused.length) {
        try {
          await deleteAdminImages(unused);
        } catch {
          console.warn("Could not clean up rejected site uploads");
        }
      }
    }
    throw error;
  }
}
