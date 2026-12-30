import DOMPurify, {
  type UponSanitizeAttributeHook,
  type UponSanitizeElementHook,
} from "isomorphic-dompurify";
import {
  createYoutubePlaceholder,
  mountYoutubePlayer,
  parseYoutubeUrl,
  YOUTUBE_CLASS,
  YOUTUBE_SELECTOR,
  type YoutubeVideo,
} from "./youtube";
import { CONTAINER_TAGS, INLINE_WRAPPER_TAGS, RAW_TAGS } from "./htmlShape";

export const RICH_TEXT_CLASSES = [
  "zivo-note",
  "zivo-warning",
  "zivo-highlight",
  "zivo-columns",
  "zivo-gallery",
  "zivo-table",
  "zivo-button",
  "zivo-text-center",
  YOUTUBE_CLASS,
] as const;
const classes = new Set<string>(RICH_TEXT_CLASSES);
const tags = [
  ...CONTAINER_TAGS,
  ...INLINE_WRAPPER_TAGS,
  ...RAW_TAGS,
  "p",
  "br",
  "wbr",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "strike",
  "code",
  "pre",
  "span",
  "blockquote",
  "a",
  "img",
  "ol",
  "ul",
  "li",
  "dt",
  "dd",
  "summary",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "colgroup",
  "col",
  "source",
];
const allowedTags = new Set(tags);
const common = ["class", "title", "lang", "dir", "aria-label"];
const media = ["src", "controls", "preload", "loop", "muted"];
const size = ["width", "height"];
const attributes = new Map<string, string[]>([
  ["a", ["href", "target", "rel"]],
  ["img", ["src", "alt", "loading", "decoding", "referrerpolicy", ...size]],
  ["video", [...media, ...size, "poster", "playsinline"]],
  ["audio", media],
  ["source", ["src", "type"]],
  ["td", ["colspan", "rowspan"]],
  ["th", ["colspan", "rowspan", "scope"]],
  ["col", ["span"]],
  ["colgroup", ["span"]],
  ["ol", ["start", "reversed", "type"]],
  ["li", ["value"]],
  ["time", ["datetime"]],
  ["details", ["open"]],
]);
const allowedAttributes = [
  ...new Set([...common, ...Array.from(attributes.values()).flat()]),
];

export function isSvgFile(name: string) {
  return /\.svg(?:$|[?#])/i.test(name.trim());
}

export function allowedRichTextUrl(value: string, link = false): boolean {
  try {
    const url = new URL(value, "https://store.invalid/");
    return (
      ["http:", "https:"].includes(url.protocol) ||
      (link && ["mailto:", "tel:"].includes(url.protocol))
    );
  } catch {
    return false;
  }
}

// The same synchronous pass produces both the safe preview and the list of
// changes that require the author's attention before saving the original.
export function inspectRichText(html: string) {
  return clean(html, false);
}

/** Parents where the editor expects inline content. */
const INLINE_PARENTS = new Set<string>([
  "li",
  "blockquote",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
  "span",
  "a",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "strike",
  "code",
  "summary",
  "caption",
  ...INLINE_WRAPPER_TAGS,
]);

function clean(html: string, render: boolean) {
  const issues = new Set<string>();
  if (!html) return { html: "", issues: [] as string[] };
  const embeds = new Map<
    Element,
    { video: YoutubeVideo; title: string | null }
  >();
  const element: UponSanitizeElementHook = (node, data) => {
    if (data.tagName !== "iframe") return;
    const frame = node as Element;
    const video = parseYoutubeUrl(frame.getAttribute("src") ?? "");
    if (!video) {
      issues.add("iframe[src]");
      frame.remove();
      return;
    }
    // The whole frame is replaced, so its other attributes are not issues.
    if (embeds.has(frame)) return;
    embeds.set(frame, { video, title: frame.getAttribute("title") });
    for (const name of frame.getAttributeNames()) frame.removeAttribute(name);
    // Keep a canonical src so the shared email sanitizer hook accepts it.
    frame.setAttribute(
      "src",
      `https://www.youtube-nocookie.com/embed/${video.id}`,
    );
  };
  const attribute: UponSanitizeAttributeHook = (node, data) => {
    const tag = node.nodeName.toLowerCase();
    if (!allowedTags.has(tag) || tag === "iframe") return;
    const { attrName: name, attrValue: value } = data;
    if (name === "class") {
      const valid = value
        .split(/\s+/)
        .filter(Boolean)
        .filter((token) => {
          if (classes.has(token)) return true;
          issues.add("class=" + token.slice(0, 60));
          return false;
        });
      data.attrValue = valid.join(" ");
      data.keepAttr = valid.length > 0;
    } else if (name === "src" && tag === "img" && isSvgFile(value)) {
      issues.add("img[src=.svg]");
      data.keepAttr = false;
    } else if (
      (!common.includes(name) && !attributes.get(tag)?.includes(name)) ||
      (["src", "poster", "href"].includes(name) &&
        !allowedRichTextUrl(value, name === "href")) ||
      (name === "target" && !["_blank", "_self"].includes(value))
    ) {
      data.keepAttr = false;
      issues.add(tag + "[" + name + "]");
    }
  };
  DOMPurify.addHook("uponSanitizeElement", element);
  DOMPurify.addHook("uponSanitizeAttribute", attribute);
  try {
    const config = {
      FORCE_BODY: true,
      ALLOWED_TAGS: tags,
      ALLOWED_ATTR: allowedAttributes,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    };
    let output: string;
    if (/<iframe/i.test(html) || (render && html.includes(YOUTUBE_CLASS))) {
      const body = DOMPurify.sanitize(html, {
        ...config,
        RETURN_DOM: true,
      }) as HTMLElement;
      for (const frame of Array.from(body.querySelectorAll("iframe"))) {
        const embed = embeds.get(frame);
        if (!embed) {
          frame.remove();
          continue;
        }
        const parent = frame.parentElement;
        const inline = INLINE_PARENTS.has(parent?.nodeName.toLowerCase() ?? "");
        const onlyChild =
          inline &&
          parent?.nodeName === "P" &&
          parent.attributes.length === 0 &&
          Array.from(parent.childNodes).every(
            (child) =>
              child === frame ||
              (child.nodeType === 3 && !child.textContent?.trim()),
          );
        const holder = createYoutubePlaceholder(
          body.ownerDocument,
          embed.video,
          inline && !onlyChild ? "span" : "div",
          embed.title,
        );
        (onlyChild && parent ? parent : frame).replaceWith(holder);
      }
      if (render) {
        for (const holder of Array.from(
          body.querySelectorAll(YOUTUBE_SELECTOR),
        ))
          mountYoutubePlayer(holder);
      }
      output = body.innerHTML;
    } else {
      output = DOMPurify.sanitize(html, config);
    }
    for (const [index, removed] of DOMPurify.removed.entries()) {
      if ("element" in removed) {
        const name = removed.element.nodeName.toLowerCase();
        // FORCE_BODY inserts a temporary <remove> before the actual input.
        if (index === 0 && name === "remove") continue;
        if (name !== "body") issues.add("<" + name + ">");
      } else if (
        removed.attribute &&
        removed.attribute.name !== "class" &&
        allowedTags.has(removed.from.nodeName.toLowerCase())
      ) {
        issues.add(
          removed.from.nodeName.toLowerCase() +
            "[" +
            removed.attribute.name +
            "]",
        );
      }
    }
    return { html: output, issues: [...issues] };
  } finally {
    DOMPurify.removeHook("uponSanitizeAttribute", attribute);
    DOMPurify.removeHook("uponSanitizeElement", element);
  }
}

/** Clean HTML in its stored form. */
export function sanitizeRichText(html: string) {
  return inspectRichText(html).html;
}

/** Clean HTML for display, with YouTube players. Never save this output. */
export function renderRichText(html: string) {
  return clean(html, true).html;
}

function storedHtml(html: string) {
  return /<iframe/i.test(html) ? sanitizeRichText(html) : html;
}

export function richTextProblems(content: unknown): string {
  if (content == null) return "";
  if (typeof content === "string")
    return inspectRichText(content).issues.join(", ");
  if (typeof content !== "object" || Array.isArray(content)) return "HTML";
  return Object.entries(content)
    .flatMap(([lang, html]) => {
      const issues =
        typeof html === "string" ? inspectRichText(html).issues : ["HTML"];
      return issues.length ? [lang + ": " + issues.join(", ")] : [];
    })
    .join(" · ");
}

/** Validate content and return the form that can pass the firewall. */
export function requireRichText<T>(content: T): T {
  const issues = richTextProblems(content);
  if (issues) throw new Error("Gen 3 HTML restrictions: " + issues);
  if (typeof content === "string") return storedHtml(content) as T;
  if (!content || typeof content !== "object") return content;
  return Object.fromEntries(
    Object.entries(content).map(([lang, html]) => [
      lang,
      storedHtml(html as string),
    ]),
  ) as T;
}
