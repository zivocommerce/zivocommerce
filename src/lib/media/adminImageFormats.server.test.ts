import { describe, expect, it } from "vitest";
import { matchesImage } from "./adminImageFormats.server";

const STATIC_FAVICON_SVG = `<?xml version="1.0" standalone="no"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 20010904//EN"
 "http://www.w3.org/TR/2001/REC-SVG-20010904/DTD/svg10.dtd">
<svg version="1.0" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <g fill="#000000" stroke="none">
    <path d="M4 4h24v24H4z"/>
  </g>
</svg>`;

describe("matchesImage svg", () => {
  it("accepts a static favicon svg with the allowed doctype", () => {
    expect(matchesImage(Buffer.from(STATIC_FAVICON_SVG), "image/svg+xml")).toBe(
      true,
    );
  });

  it("rejects an svg that contains a script", () => {
    const bytes = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
    );
    expect(matchesImage(bytes, "image/svg+xml")).toBe(false);
  });
});

it.each([
  '<image href="https://example.org/a.png"/>',
  '<path onload="alert(1)"/>',
  "<style>path{fill:red}</style>",
  '<path fill="url(https://example.org/a)"/>',
  "<foreignObject/>",
  "<animate/>",
  '<?xml-stylesheet href="a"?>',
  "<g>",
])("rejects non-static or malformed artwork %s", (fragment) => {
  expect(
    matchesImage(Buffer.from("<svg>" + fragment + "</svg>"), "image/svg+xml"),
  ).toBe(false);
});
