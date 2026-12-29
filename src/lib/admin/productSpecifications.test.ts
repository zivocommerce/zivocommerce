import { describe, expect, it } from "vitest";
import { serializeProductSpecifications } from "./productSpecifications";

describe("serializeProductSpecifications", () => {
  it("stores each locale as an object, not a second JSON string", () => {
    const payload = serializeProductSpecifications({
      "zh-TW": JSON.stringify({
        規格: "盒裝",
        __empty_0: "",
      }),
      en: JSON.stringify({ Pack: "Box" }),
      ja: "",
    });

    expect(JSON.parse(payload!)).toEqual({
      "zh-TW": { 規格: "盒裝" },
      en: { Pack: "Box" },
    });
  });

  it("returns null when every locale is empty", () => {
    expect(
      serializeProductSpecifications({
        en: JSON.stringify({ __empty_0: "" }),
      }),
    ).toBeNull();
  });
});
