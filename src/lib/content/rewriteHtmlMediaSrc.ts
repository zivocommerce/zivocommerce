const MEDIA_SRC_RE =
  /<(img|video|source)([^>]*?)\bsrc=(["'])([^"']+)\3([^>]*)>/gi;

/** Rewrite src on img, video, and source tags. Other attributes stay put. */
export function rewriteHtmlMediaSrc(
  html: string,
  rewrite: (src: string) => string,
): string {
  if (!html) return html;
  return html.replace(
    MEDIA_SRC_RE,
    (
      _match,
      tag: string,
      before: string,
      quote: string,
      src: string,
      after: string,
    ) => `<${tag}${before}src=${quote}${rewrite(src)}${quote}${after}>`,
  );
}
