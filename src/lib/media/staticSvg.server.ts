import { SaxesParser } from "saxes";

const elements = new Set(
  "svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath title desc".split(
    " ",
  ),
);
const attributes = new Set(
  "version width height viewBox preserveAspectRatio id d x y x1 y1 x2 y2 cx cy r rx ry fx fy points transform opacity fill fill-rule fill-opacity stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset stroke-opacity clip-path clip-rule offset stop-color stop-opacity gradientUnits gradientTransform".split(
    " ",
  ),
);

// Rebuild static artwork only. Never pass through XML declarations, DTDs,
// processing instructions, CSS, links or arbitrary namespaces.
export function staticSvg(bytes: Buffer): Buffer | null {
  try {
    const parser = new SaxesParser();
    const output: string[] = [];
    let depth = 0;
    function reject(): never {
      throw new Error("Unsupported SVG");
    }
    parser.on("processinginstruction", reject);
    parser.on("cdata", reject);
    parser.on("doctype", (value) => {
      if (
        !/^\s*svg PUBLIC "-\/\/W3C\/\/DTD SVG 20010904\/\/EN"\s+"http:\/\/www\.w3\.org\/TR\/2001\/REC-SVG-20010904\/DTD\/svg10\.dtd"\s*$/.test(
          value,
        )
      )
        reject();
    });
    parser.on("opentag", ({ name, attributes: attrs }) => {
      if (
        !elements.has(name) ||
        (depth === 0) !== (name === "svg") ||
        ++depth > 64
      )
        reject();
      output.push("<" + name);
      if (name === "svg") output.push(' xmlns="http://www.w3.org/2000/svg"');
      for (const [attr, value] of Object.entries(attrs)) {
        if (
          attr === "xmlns" &&
          name === "svg" &&
          value === "http://www.w3.org/2000/svg"
        )
          continue;
        if (
          !attributes.has(attr) ||
          !/^[a-zA-Z0-9#%., +()\t\r\n-]*$/.test(value) ||
          (/url/i.test(value) && !/^url\(#[a-zA-Z0-9-]+\)$/.test(value))
        )
          reject();
        output.push(" " + attr + '="' + value + '"');
      }
      output.push(">");
    });
    parser.on("text", (text) => {
      output.push(
        text
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;"),
      );
    });
    parser.on("closetag", (tag) => {
      depth--;
      output.push("</" + tag.name + ">");
    });
    parser
      .write(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
      .close();
    const result = Buffer.from(output.join(""));
    return result.length <= 4 * 1024 * 1024 ? result : null;
  } catch {
    return null;
  }
}
