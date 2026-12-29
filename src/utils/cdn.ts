/** Build a CDN cache-bust token from record timestamps or the image key. */
export function imageCacheBust(
  ...sources: Array<string | null | undefined>
): string | undefined {
  for (const source of sources) {
    if (!source?.trim()) continue;
    const trimmed = source.trim();
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) return String(parsed);
    const basename = trimmed.split("/").pop();
    if (basename) return basename;
  }
  return undefined;
}

/** Encode each path segment so keys with spaces/special chars work in img src. */
function encodeStorageKeyPath(key: string): string {
  return key
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function getCdnImageUrl(
  imageKey: string | null | undefined,
  fallbackText?: string,
  size: { width: number; height: number } = { width: 300, height: 200 },
  cacheBust?: string | null,
): string {
  const cdnUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(/\/+$/, "");

  if (imageKey) {
    const trimmed = imageKey.trim();
    if (
      trimmed.startsWith("http://") ||
      trimmed.startsWith("https://") ||
      trimmed.startsWith("/") ||
      trimmed.startsWith("data:")
    ) {
      return trimmed;
    }
    const normalized = trimmed.replace(/^\/+/, "");
    const base = cdnUrl
      ? `${cdnUrl}/${encodeStorageKeyPath(normalized)}`
      : process.env.NODE_ENV === "development"
        ? `/media/${encodeStorageKeyPath(normalized)}`
        : "";
    if (base) {
      const localPath = base.startsWith("/") && !base.startsWith("//");
      if (cacheBust && !localPath) {
        const sep = base.includes("?") ? "&" : "?";
        return `${base}${sep}v=${encodeURIComponent(cacheBust)}`;
      }
      return base;
    }
  }

  return imagePlaceholderDataUrl(size, fallbackText);
}

function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Inline so it never depends on another host: next/image skips the optimizer
 * for data URLs, and the deployed optimizer rejects remote SVG placeholders.
 */
export function imagePlaceholderDataUrl(
  size: { width: number; height: number } = { width: 300, height: 200 },
  label?: string,
): string {
  const { width, height } = size;
  const icon = Math.round(Math.min(width, height) * 0.22);
  const x = (width - icon) / 2;
  const y = (height - icon) / 2;
  const title = escapeSvgText(label || "Image");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">` +
    `<rect width="100%" height="100%" fill="#efebe5"/>` +
    `<svg x="${x}" y="${y}" width="${icon}" height="${icon}" viewBox="0 0 24 24" fill="none" stroke="#b9b1a6" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>` +
    `</svg></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function getCachedCdnImageUrl(
  imageKey: string | null | undefined,
  fallbackText?: string,
  options?: {
    updatedAt?: string | null;
    size?: { width: number; height: number };
  },
): string {
  return getCdnImageUrl(
    imageKey,
    fallbackText,
    options?.size,
    imageCacheBust(options?.updatedAt, imageKey),
  );
}

export function pickFirstImageKey(
  productImageKeys?: string[] | null,
  variantImageKeys?: string[] | null,
): string | undefined {
  const fromProduct = productImageKeys?.find(Boolean);
  if (fromProduct) return fromProduct;
  return variantImageKeys?.find(Boolean);
}
