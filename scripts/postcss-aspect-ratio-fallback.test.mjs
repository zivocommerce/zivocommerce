import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import nested from "postcss-nested";
import fallback from "../postcss-aspect-ratio-fallback.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function transform(css) {
  const result = await postcss([nested, fallback()]).process(css, {
    from: undefined,
  });
  return result.css;
}

function walkCss(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(full, out);
    else if (entry.name.endsWith(".css")) out.push(full);
  }
  return out;
}

describe("postcss-aspect-ratio-fallback", () => {
  it("adds a ::before spacer for a numeric ratio", async () => {
    const css = await transform(".photo { aspect-ratio: 1 / 1; width: 100%; }");
    assert.match(css, /@supports not \(aspect-ratio: 1 \/ 1\)/);
    assert.match(css, /\.photo::before/);
    assert.match(css, /width: 100%/);
    assert.match(css, /padding-top: 100%/);
  });

  it("treats a single number as width / 1", async () => {
    const css = await transform(".photo { aspect-ratio: 2; }");
    assert.match(css, /padding-top: 50%/);
  });

  it("keeps fallbacks inside the same media query", async () => {
    const css = await transform(`
      .photo { aspect-ratio: 4 / 3; }
      @media (max-width: 767px) {
        .photo { aspect-ratio: 16 / 9; }
      }
    `);
    assert.match(css, /padding-top: 75%/);
    assert.match(
      css,
      /@media \(max-width: 767px\)[\s\S]*padding-top: 56\.25%/,
    );
  });

  it("flattens nested selectors before writing the fallback", async () => {
    const css = await transform(`
      .shell {
        .photo { aspect-ratio: 16 / 10; }
      }
    `);
    assert.match(css, /\.shell \.photo::before/);
    assert.match(css, /padding-top: 62\.5%/);
  });

  it("adds ::before to every selector in a list", async () => {
    const css = await transform(".a, .b { aspect-ratio: 1; }");
    assert.match(css, /\.a::before, \.b::before/);
  });

  it("uses padding on iframes because they cannot host ::before", async () => {
    const css = await transform(
      "iframe:not([width]) { width: 100%; aspect-ratio: 16 / 9; height: auto; }",
    );
    assert.match(css, /box-sizing: content-box/);
    assert.match(css, /padding-bottom: 56\.25%/);
    assert.doesNotMatch(css, /iframe:not\(\[width\]\)::before/);
  });

  it("keeps a manual fallback when nested children sit between the frame and the supports block", async () => {
    const css = await transform(`
      .photo {
        aspect-ratio: 1;
        img { object-fit: contain; }
      }
      @supports not (aspect-ratio: 1 / 1) {
        .photo {
          height: 0;
          padding-top: 100%;
        }
      }
    `);
    assert.equal(
      [...css.matchAll(/@supports not \(aspect-ratio: 1 \/ 1\)/g)].length,
      1,
    );
    assert.match(css, /padding-top: 100%/);
    assert.doesNotMatch(css, /\.photo::before/);
  });

  it("covers every source aspect-ratio declaration", async () => {
    const files = walkCss(path.join(ROOT, "src/styles"));
    const missing = [];

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      if (!source.includes("aspect-ratio")) continue;
      const css = await transform(source);
      const sourceRoot = postcss.parse(source, { from: file });
      let sourceCount = 0;
      sourceRoot.walkDecls("aspect-ratio", () => {
        sourceCount += 1;
      });
      const fallbackCount = [
        ...css.matchAll(/@supports not \(aspect-ratio: 1 \/ 1\)/g),
      ].length;
      if (fallbackCount < sourceCount) {
        missing.push(
          `${path.relative(ROOT, file)} (${sourceCount} ratios, ${fallbackCount} fallbacks)`,
        );
      }
    }

    assert.deepEqual(missing, []);
  });
});
