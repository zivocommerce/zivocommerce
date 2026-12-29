import { getCdnImageUrl } from "@/utils/cdn";
import { parseLocalizedJson } from "@/i18n/locales";
import { uploadGen3LibraryObject } from "./gen3MediaLibrary";
import {
  isLibraryContentType,
  MAX_LIBRARY_FILE_BYTES,
  type MediaKind,
} from "./mediaLibraryTypes";

export type { MediaKind } from "./mediaLibraryTypes";

export function mediaKindForFile(file: File): MediaKind | null {
  if (!isLibraryContentType(file.type)) return null;
  return file.type.startsWith("video/") ? "video" : "image";
}

export function mediaFileError(file: File): "type" | "size" | null {
  if (!mediaKindForFile(file)) return "type";
  if (file.size <= 0 || file.size > MAX_LIBRARY_FILE_BYTES) return "size";
  return null;
}

export function mediaCdnUrl(storageKey: string): string {
  return getCdnImageUrl(storageKey, "Media");
}

/** Read one content-language string from a MediaAsset JSON field. */
export function localizedMediaText(value: unknown, language: string): string {
  return parseLocalizedJson(value)?.[language]?.trim() ?? "";
}

/** Persist a language map the same way other admin JSON fields are stored. */
export function mediaJsonField(map: Record<string, string>): string | null {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(map)) {
    const trimmed = value.trim();
    if (trimmed) cleaned[key] = trimmed;
  }
  return Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : null;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&"<>']/g,
    (char) =>
      ({
        "&": "&amp;",
        '"': "&quot;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
      })[char]!,
  );
}

export function mediaEmbedHtml(
  kind: MediaKind,
  url: string,
  metadata: {
    alt?: string;
    title?: string;
    description?: string;
    posterUrl?: string | null;
  } = {},
): string {
  if (kind === "video") {
    const title = metadata.title?.trim();
    const description = metadata.description?.trim();
    const poster = metadata.posterUrl?.trim();
    const caption = [
      title ? `<strong>${escapeHtml(title)}</strong>` : "",
      description ? `<p>${escapeHtml(description)}</p>` : "",
    ]
      .filter(Boolean)
      .join("");
    return `<figure><video controls playsinline src="${escapeHtml(url)}"${poster ? ` poster="${escapeHtml(poster)}"` : ""}${title ? ` aria-label="${escapeHtml(title)}"` : ""}></video>${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
  }
  const alt = metadata.alt?.trim() ?? "";
  return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" />`;
}

async function readImageSize(
  file: File,
): Promise<{ width?: number; height?: number }> {
  if (
    !file.type.startsWith("image/") ||
    typeof createImageBitmap !== "function"
  ) {
    return {};
  }
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return {};
  }
}

/** Upload directly to S3, then register the verified object with Gen 3. */
export async function uploadLibraryFile(file: File): Promise<string> {
  const error = mediaFileError(file);
  if (error === "type") throw new Error("unsupported-type");
  if (error === "size") throw new Error("file-too-large");
  return uploadGen3LibraryObject(file, await readImageSize(file));
}
