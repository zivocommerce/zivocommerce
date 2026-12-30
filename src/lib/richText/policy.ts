import type { Element, Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import { sanitize, type Schema } from "hast-util-sanitize";
import { toHtml } from "hast-util-to-html";
import { find, html as htmlProperties } from "property-information";
import {
  createYoutubePlaceholder,
  mountYoutubePlayer,
  parseYoutubeUrl,
  YOUTUBE_CLASS,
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
// HAST uses DOM property names (className, colSpan, etc.).
const propertyName = (name: string) => find(htmlProperties, name).property;
const schema: Schema = {
  tagNames: tags.filter((tag) => tag !== "iframe"),
  attributes: {
    "*": [
      ...common.filter((name) => name !== "class").map(propertyName),
      ["className", ...RICH_TEXT_CLASSES],
    ],
    ...Object.fromEntries(
      Array.from(attributes, ([tag, names]) => [tag, names.map(propertyName)]),
    ),
  },
  strip: [
    "script",
    "style",
    "svg",
    "math",
    "template",
    "iframe",
    "object",
    "noscript",
  ],
  protocols: {
    src: ["http", "https"],
    poster: ["http", "https"],
    href: ["http", "https", "mailto", "tel"],
  },
  required: {},
  ancestors: {},
};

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

function checkAttributes(node: Element, issues: Set<string>) {
  const tag = node.tagName;
  for (const [key, raw] of Object.entries(node.properties)) {
    const name = find(htmlProperties, key).attribute.toLowerCase();
    const value = String(raw ?? "");
    if (key === "className" && Array.isArray(raw)) {
      for (const token of raw)
        if (!classes.has(String(token)))
          issues.add("class=" + String(token).slice(0, 60));
    } else if (name === "src" && tag === "img" && isSvgFile(value)) {
      issues.add("img[src=.svg]");
      delete node.properties[key];
    } else if (
      (!common.includes(name) && !attributes.get(tag)?.includes(name)) ||
      (["src", "poster", "href"].includes(name) &&
        !allowedRichTextUrl(value, name === "href")) ||
      (name === "target" && !["_blank", "_self"].includes(value))
    ) {
      issues.add(tag + "[" + name + "]");
      delete node.properties[key];
    }
  }
}

function prepare(parent: Root | Element, issues: Set<string>) {
  for (const node of parent.children) {
    if (node.type !== "element") continue;
    if (node.tagName === "iframe") {
      const video = parseYoutubeUrl(String(node.properties.src ?? ""));
      if (!video) {
        issues.add("iframe[src]");
        continue;
      }
      const inline =
        parent.type === "element" && INLINE_PARENTS.has(parent.tagName);
      const sole =
        inline &&
        parent.tagName === "p" &&
        !Object.keys(parent.properties).length &&
        parent.children.every(
          (child) =>
            child === node || (child.type === "text" && !child.value.trim()),
        );
      const holder = createYoutubePlaceholder(
        video,
        inline && !sole ? "span" : "div",
        String(node.properties.title ?? ""),
      );
      if (sole) {
        Object.assign(parent, holder);
        return;
      }
      Object.assign(node, holder);
      continue;
    }
    if (!allowedTags.has(node.tagName)) issues.add("<" + node.tagName + ">");
    else checkAttributes(node, issues);
    prepare(node, issues);
  }
}

function renderPlayers(parent: Root | Element) {
  for (const node of parent.children) {
    if (node.type !== "element") continue;
    mountYoutubePlayer(node);
    renderPlayers(node);
  }
}

function clean(html: string, render: boolean) {
  if (!html) return { html: "", issues: [] as string[] };
  const issues = new Set<string>();
  const tree = fromHtml(html, { fragment: true });
  prepare(tree, issues);
  const safe = sanitize(tree, schema);
  if (render && safe.type === "root") renderPlayers(safe);
  return {
    html: toHtml(safe, { characterReferences: { useNamedReferences: true } }),
    issues: [...issues],
  };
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
