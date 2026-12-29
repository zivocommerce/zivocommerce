import { getCdnImageUrl } from "@/utils/cdn";
import { toStorageImageKey } from "@/lib/blog/storageCleanup";
import { rewriteHtmlMediaSrc } from "@/lib/content/rewriteHtmlMediaSrc";

/** Turn storage keys in rich-text HTML into CDN URLs for editor/preview. */
export function expandRichTextImageSrcsToCdn(html: string): string {
  if (!html) return html;
  return rewriteHtmlMediaSrc(html, (src) => {
    if (/^https?:\/\//i.test(src)) return src;
    return getCdnImageUrl(src, "Image");
  });
}

/** Persist relative storage keys (strip CDN host) before saving rich-text HTML. */
export function stripCdnFromRichTextImageSrcs(html: string): string {
  if (!html) return html;
  return rewriteHtmlMediaSrc(html, (src) => toStorageImageKey(src) ?? src);
}

export function expandLocalizedRichTextImages(
  map: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [lang, html] of Object.entries(map)) {
    out[lang] = expandRichTextImageSrcsToCdn(html);
  }
  return out;
}

export function stripLocalizedRichTextImages(
  map: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [lang, html] of Object.entries(map)) {
    const stripped = stripCdnFromRichTextImageSrcs(html);
    if (stripped.trim()) out[lang] = stripped;
  }
  return out;
}
