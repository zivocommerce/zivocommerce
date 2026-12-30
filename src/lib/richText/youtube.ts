import type { Element as HtmlElement } from "hast";

/**
 * The Gen 3 firewall rejects request bodies that contain <iframe>, so a
 * YouTube video is stored as a marked link and becomes a player only when
 * the content is displayed.
 */
export const YOUTUBE_CLASS = "zivo-youtube";
export const YOUTUBE_SELECTOR = `div.${YOUTUBE_CLASS}, span.${YOUTUBE_CLASS}`;

export type YoutubeVideo = { id: string; start: number };

const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

function startSeconds(value: string | null): number {
  const match = /^(?:(\d{1,3})h)?(?:(\d{1,4})m)?(?:(\d{1,6})s?)?$/.exec(
    value ?? "",
  );
  if (!match) return 0;
  const [, h = "0", m = "0", s = "0"] = match;
  const total = Number(h) * 3600 + Number(m) * 60 + Number(s);
  return total < 1_000_000 ? total : 0;
}

/** Read a video from a watch, share, shorts, live or embed URL. */
export function parseYoutubeUrl(value: string): YoutubeVideo | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  if (url.username || url.password || url.port) return null;
  let id: string | null = null;
  if (url.hostname === "youtu.be") {
    id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (HOSTS.has(url.hostname)) {
    id =
      url.pathname === "/watch"
        ? url.searchParams.get("v")
        : (/^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/.exec(
            url.pathname,
          )?.[1] ?? null);
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const start = startSeconds(
    url.searchParams.get("start") ?? url.searchParams.get("t"),
  );
  return { id, start };
}

/** Accept either a bare URL or YouTube's embed snippet. */
export function parseYoutubeInput(value: string): YoutubeVideo | null {
  const text = value.trim();
  if (!/^<iframe\b[^<>]*>\s*(?:<\/iframe>)?$/i.test(text))
    return parseYoutubeUrl(text);
  const src = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(text);
  return src
    ? parseYoutubeUrl((src[1] ?? src[2]).replace(/&amp;/g, "&"))
    : null;
}

export function youtubeWatchUrl({ id, start }: YoutubeVideo) {
  return `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}` : ""}`;
}

export function youtubePlaceholderHtml(video: YoutubeVideo) {
  const href = youtubeWatchUrl(video).replace("&", "&amp;");
  return `<div class="${YOUTUBE_CLASS}"><a href="${href}">YouTube</a></div>`;
}

/** The video of a placeholder that holds exactly one YouTube link. */
export function youtubeFromPlaceholder(element: Element): YoutubeVideo | null {
  if (!element.matches(YOUTUBE_SELECTOR)) return null;
  const children = Array.from(element.childNodes).filter(
    (child) => child.nodeType !== 3 || child.textContent?.trim(),
  );
  const link = children[0] as Element | undefined;
  if (children.length !== 1 || link?.nodeName.toLowerCase() !== "a")
    return null;
  return parseYoutubeUrl(link.getAttribute("href") ?? "");
}

export function createYoutubePlaceholder(
  video: YoutubeVideo,
  tagName: "div" | "span",
  title: string,
): HtmlElement {
  return {
    type: "element",
    tagName,
    properties: { className: [YOUTUBE_CLASS] },
    children: [
      {
        type: "element",
        tagName: "a",
        properties: {
          href: youtubeWatchUrl(video),
          ...(title ? { title } : {}),
        },
        children: [{ type: "text", value: "YouTube" }],
      },
    ],
  };
}

/** Only generate a player from one validated link after sanitization. */
export function mountYoutubePlayer(holder: HtmlElement) {
  if (
    !["div", "span"].includes(holder.tagName) ||
    !Array.isArray(holder.properties.className) ||
    !holder.properties.className.includes(YOUTUBE_CLASS)
  )
    return;
  const children = holder.children.filter(
    (node) => node.type !== "text" || node.value.trim(),
  );
  const link = children[0];
  if (children.length !== 1 || link.type !== "element" || link.tagName !== "a")
    return;
  const video = parseYoutubeUrl(String(link.properties.href ?? ""));
  if (!video) return;
  holder.children = [
    {
      type: "element",
      tagName: "iframe",
      children: [],
      properties: {
        src: `https://www.youtube-nocookie.com/embed/${video.id}${video.start ? `?start=${video.start}` : ""}`,
        title: link.properties.title || "YouTube video player",
        loading: "lazy",
        referrerPolicy: "strict-origin-when-cross-origin",
        allow:
          "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
        allowFullScreen: true,
      },
    },
  ];
}
