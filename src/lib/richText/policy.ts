import DOMPurify, {
  type UponSanitizeAttributeHook,
  type UponSanitizeElementHook,
} from "isomorphic-dompurify";
import { YOUTUBE_EMBED } from "../security/sanitizeHtml";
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
  ["iframe", ["src", "allowfullscreen", "loading", "referrerpolicy", ...size]],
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
  const issues = new Set<string>();
  if (!html) return { html: "", issues: [] as string[] };
  const element: UponSanitizeElementHook = (node, data) => {
    if (data.tagName !== "iframe") return;
    const frame = node as Element;
    if (!YOUTUBE_EMBED.test(frame.getAttribute("src") ?? "")) {
      issues.add("iframe[src]");
      frame.remove();
    }
  };
  const attribute: UponSanitizeAttributeHook = (node, data) => {
    const tag = node.nodeName.toLowerCase();
    if (!allowedTags.has(tag)) return;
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
    const clean = DOMPurify.sanitize(html, {
      FORCE_BODY: true,
      ALLOWED_TAGS: tags,
      ALLOWED_ATTR: allowedAttributes,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    });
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
    return { html: clean, issues: [...issues] };
  } finally {
    DOMPurify.removeHook("uponSanitizeAttribute", attribute);
    DOMPurify.removeHook("uponSanitizeElement", element);
  }
}

export function sanitizeRichText(html: string) {
  return inspectRichText(html).html;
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

export function requireRichText(content: unknown) {
  const issues = richTextProblems(content);
  if (issues) throw new Error("Gen 3 HTML restrictions: " + issues);
}
