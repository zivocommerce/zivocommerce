// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  inspectRichText,
  renderRichText,
  requireRichText,
  richTextProblems,
  RICH_TEXT_CLASSES,
  sanitizeRichText,
} from "./policy";
import { sanitizeHtml } from "../security/sanitizeHtml";
import { parseYoutubeInput, youtubePlaceholderHtml } from "./youtube";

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
    expect(sanitizeRichText(input)).toMatch(
      /<code>&lt;style(?:&gt;|>)<\/code>/,
    );
    expect(renderRichText(input)).toContain("allowfullscreen");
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

describe("YouTube embeds", () => {
  const id = "M7lc1UVf-VE";
  const stored = `<div class="zivo-youtube"><a href="https://www.youtube.com/watch?v=${id}">YouTube</a></div>`;
  const snippet = `<iframe width="560" height="315" src="https://www.youtube.com/embed/${id}?si=abc" frameborder="0" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;

  it("stores embed code as a link and renders a player", () => {
    expect(inspectRichText(snippet)).toEqual({ html: stored, issues: [] });
    expect(inspectRichText(stored)).toEqual({ html: stored, issues: [] });
    expect(youtubePlaceholderHtml({ id, start: 0 })).toBe(stored);
    for (const html of [snippet, stored]) {
      const shown = renderRichText(html);
      expect(shown).toContain(
        `src="https://www.youtube-nocookie.com/embed/${id}"`,
      );
      expect(shown).not.toContain("<a ");
    }
  });

  it("converts before saving and leaves other content untouched", () => {
    const plain = "<p>Plain<br/>text</p>";
    expect(requireRichText({ en: snippet, zh: plain })).toEqual({
      en: stored,
      zh: plain,
    });
    expect(requireRichText(`<p>${snippet}</p>`)).toBe(stored);
    expect(requireRichText(null)).toBeNull();
    const mixed = requireRichText(`<p>Watch ${snippet}</p>`);
    expect(mixed).toContain('<span class="zivo-youtube">');
    expect(sanitizeRichText(mixed)).toBe(mixed);
  });

  it("keeps the start time and title", () => {
    const html = requireRichText(
      `<iframe title='A "demo"' src="https://www.youtube.com/embed/${id}?start=90"></iframe>`,
    );
    expect(html).toContain("&amp;t=90");
    const shown = renderRichText(html);
    expect(shown).toContain(`${id}?start=90`);
    expect(shown).toContain('title="A &quot;demo&quot;"');
  });

  it("still converts after the email sanitizer has run", () => {
    sanitizeHtml("<p>mail</p>");
    expect(requireRichText(snippet)).toBe(stored);
  });

  it.each([
    `https://youtu.be/${id}`,
    `https://m.youtube.com/watch?v=${id}&feature=share`,
    `https://www.youtube.com/shorts/${id}`,
    snippet,
  ])("reads %s", (input) => {
    expect(parseYoutubeInput(input)).toEqual({ id, start: 0 });
  });

  it.each([
    `https://youtube.com.example.org/watch?v=${id}`,
    `https://example.org/embed/${id}`,
    `javascript://youtube.com/embed/${id}`,
    "https://www.youtube.com/watch?v=short",
  ])("ignores %s", (input) => {
    expect(parseYoutubeInput(input)).toBeNull();
    expect(
      renderRichText(
        `<div class="zivo-youtube"><a href="${input}">x</a></div>`,
      ),
    ).not.toContain("<iframe");
  });

  it("leaves ordinary YouTube links alone", () => {
    const link = `<p><a href="https://youtu.be/${id}">Watch</a></p>`;
    expect(renderRichText(link)).toBe(link);
  });
});
