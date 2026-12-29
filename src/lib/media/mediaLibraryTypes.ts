import { isManagedMediaName } from "./mediaName";
import { LIBRARY_ASSET_PREFIX } from "@/lib/blog/storageCleanup";

export const MAX_LIBRARY_FILE_BYTES = 50 * 1024 * 1024;
export const LIBRARY_MEDIA_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
} as const;
export type LibraryContentType = keyof typeof LIBRARY_MEDIA_EXTENSIONS;
export type MediaKind = "image" | "video";

export function isLibraryContentType(
  value: unknown,
): value is LibraryContentType {
  return (
    typeof value === "string" && Object.hasOwn(LIBRARY_MEDIA_EXTENSIONS, value)
  );
}

export function isManagedLibraryKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith(LIBRARY_ASSET_PREFIX) &&
    isManagedMediaName(
      value.slice(LIBRARY_ASSET_PREFIX.length),
      Object.values(LIBRARY_MEDIA_EXTENSIONS),
    )
  );
}

export type MediaAsset = {
  storageKey: string;
  fileName: string;
  contentType: LibraryContentType;
  kind: MediaKind;
  byteSize: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  title: string | null;
  description: string | null;
  posterUrl: string | null;
  isDeleting: boolean;
  createdAt: string;
};
