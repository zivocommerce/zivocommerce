import { isManagedMediaName } from "./mediaName";
export const ADMIN_IMAGE_PREFIXES = [
  "zivo-gallery/notes",
  "zivo-gallery/notegroups",
  "zivo-gallery/shelfitems",
  "zivo-gallery/groups",
  "zivo-gallery/makers",
  "zivo-gallery/pennants",
  "zivo-gallery/storefrontsite",
] as const;
export type AdminImagePrefix = (typeof ADMIN_IMAGE_PREFIXES)[number];
export const ADMIN_IMAGE_MAX_BYTES = 4 * 1024 * 1024;

export function isAdminImagePrefix(
  value: string | null,
): value is AdminImagePrefix {
  return ADMIN_IMAGE_PREFIXES.some((prefix) => prefix === value);
}

/** Folder picks often report an empty or generic type. Prefer the filename then. */
export function adminImageContentType(
  fileName: string,
  browserType?: string,
): string {
  const type = browserType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (type.startsWith("image/")) return type;
  switch (fileName.split(".").pop()?.toLowerCase()) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    case "ico":
      return "image/x-icon";
    case "avif":
      return "image/avif";
    default:
      return "application/octet-stream";
  }
}

export function isManagedAdminImageKey(key: string): boolean {
  const prefix = key.slice(0, key.lastIndexOf("/"));
  const name = key.slice(key.lastIndexOf("/") + 1);
  return (
    isAdminImagePrefix(prefix) &&
    isManagedMediaName(name, ["jpg", "png", "webp", "gif", "svg", "ico"])
  );
}
