import { describe, expect, it } from "vitest";
import {
  inspectRichText,
  richTextProblems,
  RICH_TEXT_CLASSES,
  sanitizeRichText,
} from "./policy";
import { sanitizeHtml } from "../security/sanitizeHtml";

describe("Gen 3 product and article HTML", () => {
  it("accepts all theme classes and retains only allowed tokens", () => {
    for (const name of RICH_TEXT_CLASSES) {
      const input = `<p class="${name}">Body</p>`;
      expect(inspectRichText(input)).toEqual({ html: input, issues: [] });
    }
    expect(
      inspectRichText('<p class="other zivo-note zivo-text-center">Hi</p>'),
    ).toEqual({
      html: '<p class="zivo-note zivo-text-center">Hi</p>',
      issues: ["class=other"],
    });
  });

  it.each([
    ['<p id="top">Body</p>', "p[id]"],
    ['<div STYLE="color:red">Body</div>', "div[style]"],
    ["<style>p{color:red}</style>", "<style>"],
    ['<script type="text/plain">note</script>', "<script>"],
    ["<svg><circle /></svg>", "<svg>"],
    ['<img src="icon.svg">', "img[src=.svg]"],
    ['<img src="item.jpg" onerror="noop()">', "img[onerror]"],
    ['<a href="javascript:void(0)">link</a>', "a[href]"],
    ['<iframe src="https://example.org"></iframe>', "iframe[src]"],
    ['<a data-id="1">text</a>', "a[data-id]"],
  ])("reports and removes unsupported markup in %s", (input, issue) => {
    const result = inspectRichText(input);
    expect(result.issues).toContain(issue);
    expect(result.html).not.toBe(input);
    expect(richTextProblems(result.html)).toBe("");
  });

  it("allows local media, storefront links, approved embeds, and literal code", () => {
    const input =
      '<a href="/products">Shop</a><img src="item.jpg" alt="item"><code>&lt;style&gt;</code><iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk" allowfullscreen></iframe>';
    expect(richTextProblems(input)).toBe("");
    expect(sanitizeRichText(input)).toContain("allowfullscreen");
  });

  it("reports affected locales and keeps email formatting independent", () => {
    const html = '<p style="color:red">Hi</p>';
    expect(richTextProblems({ zh: "你好", en: html })).toBe("en: p[style]");
    expect(sanitizeHtml(html)).toBe(html);
    expect(sanitizeRichText(html)).toBe("<p>Hi</p>");
    expect(
      sanitizeRichText('<iframe src="https://example.org"></iframe>'),
    ).toBe("");
  });
});
