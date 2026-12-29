const IMG_SRC_RE =
  /<(?:img|video|source)\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi;

/** Shared media library. These objects are deleted only from the media screen. */
export const LIBRARY_ASSET_PREFIX = "zivo-gallery/vault/";

export function isLibraryAssetKey(key: string): boolean {
  return key.startsWith(LIBRARY_ASSET_PREFIX);
}

export function omitLibraryAssetKeys(keys: Iterable<string>): string[] {
  return [...new Set(keys)].filter((key) => key && !isLibraryAssetKey(key));
}

/** Normalize an img src / cover key to an S3 storage path under zivo-gallery/. */
export function toStorageImageKey(
  raw: string | null | undefined,
  cdnUrl: string | undefined = process.env.NEXT_PUBLIC_MEDIA_BASE_URL,
): string | null {
  if (!raw?.trim()) return null;

  let key = raw.trim();

  if (key.startsWith("/media/zivo-gallery/")) key = key.slice(7);
  if (cdnUrl) {
    const base = /^https?:\/\//i.test(cdnUrl) ? cdnUrl : `https://${cdnUrl}`;
    const prefix = base.replace(/\/+$/, "") + "/";
    if (key.startsWith(prefix)) {
      key = key.slice(prefix.length);
    }
  }

  // Strip query/hash (e.g. CDN cache-bust)
  key = key.split(/[?#]/)[0];
  key = key.replace(/^\/+/, "");

  if (key.startsWith("http://") || key.startsWith("https://")) {
    return null;
  }

  // CDN URLs encode spaces etc.; storage keys are stored decoded
  try {
    key = decodeURIComponent(key);
  } catch {
    // keep raw key if malformed
  }

  if (!key.startsWith("zivo-gallery/")) {
    return null;
  }

  return key;
}

/** Extract unique zivo-gallery/ keys from HTML content. */
export function extractStorageImageKeys(
  html: string | null | undefined,
  cdnUrl: string | undefined = process.env.NEXT_PUBLIC_MEDIA_BASE_URL,
): string[] {
  if (!html) return [];

  const keys = new Set<string>();
  for (const match of html.matchAll(IMG_SRC_RE)) {
    const key = toStorageImageKey(match[1], cdnUrl);
    if (key) keys.add(key);
  }
  return [...keys];
}

export function collectBlogPostImageKeys(post: {
  coverImageKey?: string | null;
  content?: string | null;
}): string[] {
  const keys = new Set<string>();
  const cover = toStorageImageKey(post.coverImageKey);
  if (cover) keys.add(cover);
  for (const key of extractStorageImageKeys(post.content)) {
    keys.add(key);
  }
  return [...keys];
}

export function diffRemovedImageKeys(
  previousKeys: Iterable<string>,
  nextKeys: Iterable<string>,
): string[] {
  const next = new Set(nextKeys);
  return [...new Set(previousKeys)].filter((key) => !next.has(key));
}
