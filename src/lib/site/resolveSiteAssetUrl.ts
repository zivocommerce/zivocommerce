import { isManagedAdminImageKey } from "@/lib/media/adminImages";
import { getCdnImageUrl } from "@/utils/cdn";

/** Uploaded assets already have unique names. Remote URLs use cacheVersion. */
export function resolveSiteAssetUrl(
  path: string | null | undefined,
  fallbackText?: string,
  cacheVersion?: string,
): string {
  const key = path?.trim();
  const url = getCdnImageUrl(key, fallbackText);
  const version = cacheVersion?.trim();
  // Amplify's optimizer expects query-free paths for local public files.
  if (!version || !/^https?:\/\//i.test(url) || !URL.canParse(url)) return url;

  const { pathname, searchParams } = new URL(url);
  const prefix = pathname.lastIndexOf("/zivo-gallery/");
  if (prefix >= 0) {
    try {
      if (
        isManagedAdminImageKey(decodeURIComponent(pathname.slice(prefix + 1)))
      )
        return url;
    } catch {
      return url;
    }
  }
  // Preserve explicit versions and signed query strings byte for byte.
  if (
    searchParams.has("v") ||
    [...searchParams.keys()].some((name) =>
      /^(?:x-amz-signature|x-goog-signature|signature|sig|token)$/i.test(name),
    )
  )
    return url;

  const split = url.indexOf("#");
  const base = split < 0 ? url : url.slice(0, split);
  const hash = split < 0 ? "" : url.slice(split);
  return `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}${hash}`;
}
