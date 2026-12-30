import DOMPurify from "isomorphic-dompurify";

export const YOUTUBE_EMBED =
  /^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]{11}(?:\?[^\s"#]*)?$/;

let youtubeHookReady = false;

function allowYoutubeEmbedsOnly() {
  if (youtubeHookReady) return;
  youtubeHookReady = true;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName !== "iframe") return;
    const frame = node as Element;
    const src = frame.getAttribute("src") || "";
    if (!YOUTUBE_EMBED.test(src)) {
      frame.remove();
    }
  });
}

export function sanitizeHtml(html: string): string {
  if (!html) return "";
  try {
    allowYoutubeEmbedsOnly();
    return DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      ADD_TAGS: ["iframe", "video", "source"],
      ADD_ATTR: [
        "target",
        "rel",
        "allow",
        "allowfullscreen",
        "frameborder",
        "referrerpolicy",
        "controls",
        "playsinline",
        "poster",
        "preload",
      ],
    });
  } catch (error) {
    console.error("sanitizeHtml error:", error);
    return "";
  }
}
