// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { youtubePlaceholderHtml } from "@/lib/richText/youtube";
import { richTextExtensions } from "@/lib/richText/extensions";
import {
  canonicalHtml,
  prepareEditorHtml,
  serializeEditorHtml,
} from "@/lib/richText/editorHtml";

const editors: Editor[] = [];

afterEach(() => {
  while (editors.length) editors.pop()?.destroy();
});

function load(html: string) {
  const prepared = prepareEditorHtml(html);
  const editor = new Editor({
    extensions: richTextExtensions(),
    content: prepared,
  });
  editors.push(editor);
  return { editor, prepared };
}

function roundTrip(html: string) {
  const { editor, prepared } = load(html);
  return { prepared, output: serializeEditorHtml(editor.state.doc) };
}

function expectLossless(html: string) {
  const { prepared, output } = roundTrip(html);
  expect(canonicalHtml(output)).toBe(canonicalHtml(prepared));
}

/** `samples/` is gitignored, so CI checkouts do not have it. */
const SAMPLES_ROOT = path.resolve(__dirname, "../../../samples");
const HAS_SAMPLES = existsSync(SAMPLES_ROOT);

function sampleHtml(): Array<[string, string]> {
  if (!HAS_SAMPLES) return [];
  const root = SAMPLES_ROOT;
  const found: Array<[string, string]> = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".json")) collect(full);
    }
  };
  const collect = (file: string) => {
    const visit = (value: unknown, key: string) => {
      if (typeof value === "string") {
        if (/^(detailContent|content)(\.|$)/.test(key) && /<\w/.test(value)) {
          found.push([`${path.relative(root, file)} ${key}`, value]);
        }
        return;
      }
      if (value && typeof value === "object") {
        for (const [child, nested] of Object.entries(value)) {
          const next = /^\d+$/.test(child)
            ? key
            : key
              ? `${key}.${child}`
              : child;
          visit(nested, Array.isArray(value) ? key : next);
        }
      }
    };
    visit(JSON.parse(readFileSync(file, "utf8")), "");
  };
  walk(root);
  return found;
}

describe("rich text editor round trip", () => {
  it("retains theme classes on headings, links, highlights and containers", () => {
    const html =
      '<div class="zivo-columns"><section class="zivo-note"><h2 class="zivo-text-center">Title</h2><p><span class="zivo-highlight">Sale</span> <a class="zivo-button" href="/sale">Open</a></p></section><div class="zivo-gallery"><img src="sample.jpg" alt="Sample"></div></div>';
    expect(canonicalHtml(roundTrip(html).output)).toBe(canonicalHtml(html));
  });

  it("keeps wrapper divs and images after cleaning inline styles", () => {
    expectLossless(
      '<div style="display:flex;gap:0"><div style="width:24px;height:2px;background:#c4b49a"></div>' +
        '<div style="flex:1;font-weight:700">Materials</div>' +
        '<div style="line-height:0"><img src="https://cdn.example/a.jpg" alt="Sample Product" style="width:100%"></div></div>',
    );
  });

  it("keeps links and text after cleaning paragraph styles", () => {
    expectLossless(
      '<p style="margin:0 0 28px;color:#2a2a28;text-align:center">Built with <strong>zivocommerce</strong>, see ' +
        '<a href="https://zivocommerce.example" target="_blank" rel="noopener noreferrer" style="color:#8a6a4a">zivocommerce.example</a>.</p>',
    );
  });

  it("keeps table sections, header cells, and plain cell text", () => {
    expectLossless(
      '<table class="spec"><thead><tr><th>Key</th><th>Value</th></tr></thead>' +
        '<tbody><tr><td>Size</td><td style="color:red">80 cm</td></tr>' +
        "<tr><td><p>Wrapped</p><p>Two lines</p></td><td></td></tr></tbody></table>",
    );
  });

  it("keeps figures with video, YouTube iframes, and list items without <p>", () => {
    expectLossless(
      '<figure><video controls playsinline src="https://cdn.example/clip.mp4" poster="https://cdn.example/p.jpg"></video>' +
        "<figcaption><strong>Title</strong></figcaption></figure>" +
        '<p style="text-align:center"><iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" allowfullscreen></iframe></p>' +
        "<ul><li>One</li><li><p>Two</p><p>Three</p></li></ul><blockquote>Quote</blockquote>",
    );
  });

  it("shows YouTube placeholders as players and saves them as links", () => {
    const frame =
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>';
    const html = `${frame}<p>Intro ${frame}</p><div class="zivo-note">${frame}</div><ul><li>${frame}</li></ul>`;
    expectLossless(html);
    const { editor } = load(html);
    expect(editor.view.dom.querySelectorAll("iframe")).toHaveLength(4);
    editor.commands.insertContentAt(0, {
      type: "rawBlock",
      attrs: { html: youtubePlaceholderHtml({ id: "M7lc1UVf-VE", start: 5 }) },
    });
    const output = serializeEditorHtml(editor.state.doc);
    expect(output).toContain("M7lc1UVf-VE&amp;t=5");
    expect(output).not.toContain("<iframe");
  });

  it("detects HTML the editor cannot represent, so it can warn", () => {
    const { prepared, output } = roundTrip(
      '<p><a name="top">Anchor without href</a></p>',
    );
    expect(canonicalHtml(output)).not.toBe(canonicalHtml(prepared));
  });

  it("does not report empty content as an empty paragraph", () => {
    expect(roundTrip("").output).toBe("");
  });

  it("keeps approved classes across edits and removes unsafe formatting", () => {
    const { editor } = load(
      '<div class="zivo-note custom" style="padding:4px"><p id="a" style="color:#333">Hello</p></div>',
    );
    editor.commands.setTextSelection(editor.state.doc.content.size - 2);
    editor.commands.insertContent("!");
    expect(serializeEditorHtml(editor.state.doc)).toBe(
      '<div class="zivo-note"><p>Hello!</p></div>',
    );
  });
});

describe.skipIf(!HAS_SAMPLES)("rich text round trip on local samples", () => {
  const samples = sampleHtml();

  it("finds sample HTML to check", () => {
    expect(samples.length).toBeGreaterThan(10);
  });

  it.each(samples)("keeps %s unchanged", (_name, html) => {
    expectLossless(html);
  });
});
