import { Extension, Mark, Node, type AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import Underline from "@tiptap/extension-underline";
import Strike from "@tiptap/extension-strike";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import {
  BackgroundColor,
  Color,
  TextStyle,
} from "@tiptap/extension-text-style";
import { sanitizeHtml } from "@/lib/security/sanitizeHtml";
import {
  CONTAINER_TAGS,
  INLINE_WRAPPER_TAGS,
  RAW_TAGS,
  elementAttributes,
  hasOnlyInlineChildren,
  isRawInlineTag,
  sitsInInlineContext,
  styleWithout,
} from "@/lib/richText/htmlShape";

/** Marks a list item / blockquote whose text was not wrapped in <p>. */
export const BARE_TEXT_ATTR = "data-rt-bare";

const ATTR_BAG = {
  tag: { default: "div", rendered: false },
  attrs: { default: {}, rendered: false },
} as const;

function htmlFromString(html: string): globalThis.Node {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content.firstChild ?? document.createTextNode("");
}

/**
 * Two node types per wrapper tag: one holding blocks, one holding text.
 * A single `block+` type would wrap bare text in <p> and change spacing.
 */
function wrapperNodes(options: {
  name: string;
  tags: readonly string[];
  group?: string;
  isolating?: boolean;
}) {
  const shared = {
    group: options.group,
    isolating: options.isolating,
    defining: true,
    addAttributes: () => ATTR_BAG,
    renderHTML: ({ node }: { node: { attrs: Record<string, unknown> } }) =>
      [
        node.attrs.tag as string,
        node.attrs.attrs as Record<string, string>,
        0,
      ] as const,
  };

  const blocks = Node.create({
    ...shared,
    name: options.name,
    content: "block+",
    parseHTML: () =>
      options.tags.map((tag) => ({
        tag,
        getAttrs: (element: HTMLElement) =>
          hasOnlyInlineChildren(element)
            ? false
            : { tag, attrs: elementAttributes(element) },
      })),
  });

  const text = Node.create({
    ...shared,
    name: `${options.name}Text`,
    content: "inline*",
    parseHTML: () =>
      options.tags.map((tag) => ({
        tag,
        getAttrs: (element: HTMLElement) =>
          hasOnlyInlineChildren(element)
            ? { tag, attrs: elementAttributes(element) }
            : false,
      })),
    addKeyboardShortcuts(): Record<string, () => boolean> {
      if (!options.isolating) return {};
      return {
        Enter: () =>
          this.editor.isActive(this.name) &&
          this.editor.commands.setHardBreak(),
      };
    },
  });

  return [blocks, text];
}

/** Opaque HTML (video, iframe, svg…) kept byte-for-byte; edit in HTML mode. */
function rawNode(inline: boolean) {
  const tags = inline ? RAW_TAGS.filter(isRawInlineTag) : RAW_TAGS;
  return Node.create({
    name: inline ? "rawInline" : "rawBlock",
    group: inline ? "inline" : "block",
    inline,
    atom: true,
    selectable: true,
    draggable: true,
    addAttributes: () => ({ html: { default: "", rendered: false } }),
    parseHTML: () =>
      tags.map((tag) => ({
        tag,
        priority: 60,
        getAttrs: (element: HTMLElement) =>
          sitsInInlineContext(element) === inline
            ? { html: element.outerHTML }
            : false,
      })),
    renderHTML: ({ node }) =>
      htmlFromString(node.attrs.html as string) as unknown as [string],
    addNodeView:
      () =>
      ({ node }) => {
        const dom = document.createElement(inline ? "span" : "div");
        dom.className = "rt-raw";
        dom.contentEditable = "false";
        const html = node.attrs.html as string;
        if (/^<style\b/i.test(html)) {
          dom.textContent = "<style>";
          dom.classList.add("rt-raw-label");
        } else {
          dom.innerHTML = sanitizeHtml(html);
        }
        return { dom };
      },
  });
}

const InlineWrapper = Mark.create({
  name: "htmlInline",
  excludes: "",
  addAttributes: () => ATTR_BAG,
  parseHTML: () =>
    INLINE_WRAPPER_TAGS.map((tag) => ({
      tag,
      getAttrs: (element: HTMLElement) => ({
        tag,
        attrs: elementAttributes(element),
      }),
    })),
  renderHTML: ({ mark }) => [
    mark.attrs.tag as string,
    mark.attrs.attrs as Record<string, string>,
    0,
  ],
});

const TableNodes = [
  Node.create({
    name: "htmlTable",
    group: "block",
    content: "htmlTableCaption? htmlTableColgroup* htmlTableSection*",
    isolating: true,
    addAttributes: () => ATTR_BAG,
    parseHTML: () => [
      {
        tag: "table",
        getAttrs: (element: HTMLElement) => ({
          tag: "table",
          attrs: elementAttributes(element),
        }),
      },
    ],
    renderHTML: ({ node }) => ["table", node.attrs.attrs, 0],
  }),
  Node.create({
    name: "htmlTableCaption",
    content: "inline*",
    addAttributes: () => ATTR_BAG,
    parseHTML: () => [
      {
        tag: "caption",
        getAttrs: (element: HTMLElement) => ({
          tag: "caption",
          attrs: elementAttributes(element),
        }),
      },
    ],
    renderHTML: ({ node }) => ["caption", node.attrs.attrs, 0],
  }),
  Node.create({
    name: "htmlTableColgroup",
    atom: true,
    addAttributes: () => ({ html: { default: "", rendered: false } }),
    parseHTML: () => [
      {
        tag: "colgroup",
        getAttrs: (element: HTMLElement) => ({ html: element.outerHTML }),
      },
    ],
    renderHTML: ({ node }) =>
      htmlFromString(node.attrs.html as string) as unknown as [string],
  }),
  Node.create({
    name: "htmlTableSection",
    content: "htmlTableRow*",
    addAttributes: () => ATTR_BAG,
    parseHTML: () =>
      ["thead", "tbody", "tfoot"].map((tag) => ({
        tag,
        getAttrs: (element: HTMLElement) => ({
          tag,
          attrs: elementAttributes(element),
        }),
      })),
    renderHTML: ({ node }) => [node.attrs.tag, node.attrs.attrs, 0],
  }),
  Node.create({
    name: "htmlTableRow",
    content: "(htmlCell | htmlCellText)*",
    addAttributes: () => ATTR_BAG,
    parseHTML: () => [
      {
        tag: "tr",
        getAttrs: (element: HTMLElement) => ({
          tag: "tr",
          attrs: elementAttributes(element),
        }),
      },
    ],
    renderHTML: ({ node }) => ["tr", node.attrs.attrs, 0],
  }),
  ...wrapperNodes({ name: "htmlCell", tags: ["td", "th"], isolating: true }),
];

const TEXT_BLOCKS = ["paragraph", "heading"];
const STYLED_NODES = [
  ...TEXT_BLOCKS,
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "codeBlock",
  "horizontalRule",
];
const STYLED_MARKS = ["bold", "italic", "underline", "strike", "code"];
const IMAGE_NODES = ["image", "inlineImage"];

function keepAttribute(
  name: string,
  read?: (element: HTMLElement) => string | null,
) {
  return {
    default: null,
    parseHTML: read ?? ((element: HTMLElement) => element.getAttribute(name)),
    renderHTML: (attributes: Record<string, unknown>) => {
      const key = attributeKey(name);
      return attributes[key] ? { [name]: attributes[key] } : {};
    },
  };
}

function attributeKey(name: string) {
  return `html_${name.replace(/-/g, "_")}`;
}

function keepAttributes(names: string[]) {
  return Object.fromEntries(
    names.map((name) => [attributeKey(name), keepAttribute(name)]),
  );
}

/** Keeps class/style/id etc. that StarterKit nodes would otherwise drop. */
const PreserveAttributes = Extension.create({
  name: "preserveAttributes",
  addGlobalAttributes: () => [
    {
      types: TEXT_BLOCKS,
      attributes: {
        ...keepAttributes(["class", "id", "title", "lang", "dir"]),
        [attributeKey("style")]: keepAttribute("style", (element) =>
          styleWithout(element.getAttribute("style"), ["text-align"]),
        ),
      },
    },
    {
      types: STYLED_NODES.filter((type) => !TEXT_BLOCKS.includes(type)),
      attributes: keepAttributes([
        "class",
        "style",
        "id",
        "title",
        "lang",
        "dir",
      ]),
    },
    {
      types: STYLED_MARKS,
      attributes: keepAttributes(["class", "style", "id", "title", "lang"]),
    },
    { types: ["link"], attributes: keepAttributes(["style", "id", "lang"]) },
    {
      types: ["textStyle"],
      attributes: {
        ...keepAttributes(["class", "id", "title", "lang", "dir"]),
        [attributeKey("style")]: keepAttribute("style", (element) =>
          styleWithout(element.getAttribute("style"), [
            "color",
            "background-color",
          ]),
        ),
      },
    },
    {
      types: IMAGE_NODES,
      attributes: keepAttributes([
        "class",
        "style",
        "id",
        "srcset",
        "sizes",
        "loading",
        "decoding",
        "referrerpolicy",
      ]),
    },
    {
      types: ["listItem", "blockquote"],
      attributes: {
        bareText: {
          default: false,
          parseHTML: (element: HTMLElement) =>
            element.childNodes.length > 0 && hasOnlyInlineChildren(element),
          renderHTML: (attributes: Record<string, unknown>) =>
            attributes.bareText ? { [BARE_TEXT_ATTR]: "" } : {},
        },
      },
    },
  ],
});

function imageNode(inline: boolean) {
  const base = inline ? Image.extend({ name: "inlineImage" }) : Image;
  return base
    .extend({
      parseHTML() {
        return [
          {
            tag: "img[src]",
            getAttrs: (element: HTMLElement) =>
              sitsInInlineContext(element) === inline ? {} : false,
          },
        ];
      },
    })
    .configure({ inline, allowBase64: true });
}

/** Only real tags become marks; inline `font-weight` etc. stay as CSS. */
const TagOnlyBold = Bold.extend({
  parseHTML: () => [
    { tag: "strong" },
    {
      tag: "b",
      getAttrs: (element: HTMLElement) =>
        element.style.fontWeight !== "normal" && null,
    },
  ],
});
const TagOnlyItalic = Italic.extend({
  parseHTML: () => [
    { tag: "em" },
    {
      tag: "i",
      getAttrs: (element: HTMLElement) =>
        element.style.fontStyle !== "normal" && null,
    },
  ],
});
const TagOnlyUnderline = Underline.extend({ parseHTML: () => [{ tag: "u" }] });
const TagOnlyStrike = Strike.extend({
  parseHTML: () => [{ tag: "s" }, { tag: "del" }, { tag: "strike" }],
});

const AnySpanTextStyle = TextStyle.extend({
  parseHTML: () => [
    {
      tag: "span",
      consuming: false,
      getAttrs: (element: HTMLElement) =>
        element.attributes.length > 0 ? {} : false,
    },
  ],
});

export function richTextExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      bold: false,
      italic: false,
      underline: false,
      strike: false,
      link: false,
      trailingNode: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
    }),
    TagOnlyBold,
    TagOnlyItalic,
    TagOnlyUnderline,
    TagOnlyStrike,
    Link.configure({
      openOnClick: false,
      HTMLAttributes: { target: null, rel: null, class: null },
    }),
    AnySpanTextStyle,
    Color,
    BackgroundColor,
    TextAlign.configure({ types: TEXT_BLOCKS }),
    imageNode(false),
    imageNode(true),
    InlineWrapper,
    ...wrapperNodes({
      name: "htmlBlock",
      tags: CONTAINER_TAGS,
      group: "block",
    }),
    ...TableNodes,
    rawNode(false),
    rawNode(true),
    PreserveAttributes,
  ];
}
