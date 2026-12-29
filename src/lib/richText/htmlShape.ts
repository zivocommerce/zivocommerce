/**
 * Tag tables shared by the TipTap schema and the fidelity check.
 * Imported HTML (official packs, pasted embeds) uses far more than the
 * paragraph/heading/list subset a WYSIWYG editor models by default.
 */

/** Generic wrappers kept as editable containers with all their attributes. */
export const CONTAINER_TAGS = [
  "div",
  "section",
  "article",
  "aside",
  "header",
  "footer",
  "main",
  "nav",
  "address",
  "figure",
  "figcaption",
  "hgroup",
  "center",
] as const;

/** Kept verbatim as one non-editable node; edit them in HTML mode. */
export const RAW_TAGS = [
  "video",
  "audio",
  "iframe",
  "svg",
  "picture",
  "canvas",
  "embed",
  "object",
  "details",
  "dl",
  "form",
  "style",
  "button",
  "input",
  "select",
  "textarea",
  "map",
] as const;

/** Raw tags that can sit inside a line of text. */
const RAW_INLINE_TAGS = new Set([
  "video",
  "audio",
  "iframe",
  "svg",
  "picture",
  "canvas",
  "embed",
  "object",
  "button",
  "input",
  "select",
  "textarea",
  "map",
]);

/** Inline wrappers with no dedicated mark; kept with their attributes. */
export const INLINE_WRAPPER_TAGS = [
  "sup",
  "sub",
  "small",
  "big",
  "mark",
  "abbr",
  "cite",
  "q",
  "time",
  "kbd",
  "var",
  "samp",
  "dfn",
  "font",
  "ins",
  "bdi",
  "bdo",
  "data",
  "label",
  "tt",
] as const;

const PHRASING_TAGS = new Set<string>([
  "a",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "code",
  "span",
  "br",
  "wbr",
  "img",
  ...INLINE_WRAPPER_TAGS,
  ...RAW_INLINE_TAGS,
]);

const TEXTBLOCK_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
]);

/** Wrappers whose inline-only children stay unwrapped (no injected <p>). */
const FLEX_PARENT_TAGS = new Set<string>([
  ...CONTAINER_TAGS,
  "td",
  "th",
  "li",
  "blockquote",
]);

function tagOf(node: Node): string {
  return (node as Element).tagName?.toLowerCase() ?? "";
}

/** True when every child is text or phrasing content. */
export function hasOnlyInlineChildren(element: Element): boolean {
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 || child.nodeType === 8) continue;
    if (child.nodeType !== 1) return false;
    if (!PHRASING_TAGS.has(tagOf(child))) return false;
  }
  return true;
}

/** Whether an img / iframe / video at this position belongs to a line of text. */
export function sitsInInlineContext(element: Element): boolean {
  const parent = element.parentElement;
  if (!parent) return false;
  const tag = tagOf(parent);
  if (TEXTBLOCK_TAGS.has(tag) || PHRASING_TAGS.has(tag)) return true;
  if (FLEX_PARENT_TAGS.has(tag)) return hasOnlyInlineChildren(parent);
  return false;
}

export function isRawInlineTag(tag: string): boolean {
  return RAW_INLINE_TAGS.has(tag);
}

export function elementAttributes(element: Element): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const attr of Array.from(element.attributes)) {
    attrs[attr.name] = attr.value;
  }
  return attrs;
}

/** Drop CSS properties another extension owns, so they are not written twice. */
export function styleWithout(
  style: string | null,
  owned: readonly string[],
): string | null {
  if (!style) return null;
  const kept = style
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      const property = part.split(":")[0]?.trim().toLowerCase();
      return property ? !owned.includes(property) : false;
    });
  return kept.length > 0 ? kept.join("; ") : null;
}
