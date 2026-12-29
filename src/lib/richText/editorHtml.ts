import { DOMSerializer, type Node as PmNode } from "@tiptap/pm/model";
import { sanitizeHtml } from "@/lib/security/sanitizeHtml";
import { BARE_TEXT_ATTR } from "@/lib/richText/extensions";

function parseFragment(html: string): DocumentFragment {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content;
}

function fragmentHtml(fragment: DocumentFragment): string {
  const container = document.createElement("div");
  container.appendChild(fragment);
  return container.innerHTML;
}

/** Sanitized HTML ready for the editor. */
export function prepareEditorHtml(html: string): string {
  return sanitizeHtml(html);
}

/**
 * ProseMirror writes `style` through `el.style.cssText`, which rewrites
 * colors/units and drops any property the browser does not know. Hiding
 * `style` makes it fall back to setAttribute so the CSS is kept as written.
 */
function documentHtml(doc: PmNode): string {
  const target = document.implementation.createHTMLDocument();
  const createElement = target.createElement.bind(target);
  target.createElement = ((
    tagName: string,
    options?: ElementCreationOptions,
  ) => {
    const element = createElement(tagName, options);
    Object.defineProperty(element, "style", { value: null });
    return element;
  }) as Document["createElement"];
  const fragment = DOMSerializer.fromSchema(doc.type.schema).serializeFragment(
    doc.content,
    { document: target },
  );
  const container = createElement("div");
  container.appendChild(fragment);
  return container.innerHTML;
}

/** Editor output in the shape it was imported (no injected <p> in <li>). */
export function serializeEditorHtml(doc: PmNode): string {
  const editorHtml = documentHtml(doc);
  if (editorHtml === "<p></p>") return "";
  const fragment = parseFragment(editorHtml);
  for (const element of Array.from(
    fragment.querySelectorAll(`[${BARE_TEXT_ATTR}]`),
  )) {
    element.removeAttribute(BARE_TEXT_ATTR);
    const children = Array.from(element.childNodes).filter(
      (child) => child.nodeType !== 3 || child.textContent?.trim(),
    );
    const only = children[0] as Element | undefined;
    if (
      children.length === 1 &&
      only?.tagName === "P" &&
      only.attributes.length === 0
    ) {
      only.replaceWith(...Array.from(only.childNodes));
    }
  }
  return fragmentHtml(fragment);
}

const SAME_TAG: Record<string, string> = {
  b: "strong",
  i: "em",
  strike: "s",
  del: "s",
};

function canonicalStyle(style: string): string {
  return style
    .split(";")
    .map((part) => {
      const index = part.indexOf(":");
      if (index < 0) return "";
      const property = part.slice(0, index).trim().toLowerCase();
      const value = part
        .slice(index + 1)
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\s*,\s*/g, ",")
        .replace(/["']/g, "");
      return property && value ? `${property}:${value}` : "";
    })
    .filter(Boolean)
    .sort()
    .join(";");
}

function canonicalNode(node: ChildNode): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? "").replace(/\s+/g, " ");
  }
  if (node.nodeType !== 1) return "";
  const element = node as Element;
  const tag = element.tagName.toLowerCase();
  const inner = Array.from(element.childNodes).map(canonicalNode).join("");
  if (tag === "span" && element.attributes.length === 0) return inner;
  const attrs = Array.from(element.attributes)
    .map((attr) => {
      const value =
        attr.name === "style" ? canonicalStyle(attr.value) : attr.value.trim();
      return value ? `${attr.name}="${value}"` : "";
    })
    .filter(Boolean)
    .sort()
    .join(" ");
  const name = SAME_TAG[tag] ?? tag;
  return `<${name}${attrs ? ` ${attrs}` : ""}>${inner}</${name}>`;
}

/**
 * Structure-and-attributes fingerprint used to tell whether the visual editor
 * can represent some HTML without changing it. Ignores formatting whitespace.
 */
export function canonicalHtml(html: string): string {
  const fragment = parseFragment(html);
  return Array.from(fragment.childNodes)
    .map(canonicalNode)
    .join("")
    .replace(/\s*(<[^>]+>)\s*/g, "$1")
    .trim();
}
