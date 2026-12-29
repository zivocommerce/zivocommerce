import manifest from "../../package.json";
import { describe, expect, it } from "vitest";
import { PRODUCT_NAME, PRODUCT_SLUG, PRODUCT_VERSION } from "./product";

describe("product identity", () => {
  it("keeps the public name zivocommerce", () => {
    expect(PRODUCT_NAME).toBe("zivocommerce");
    expect(PRODUCT_SLUG).toBe("zivocommerce");
  });

  it("pins the admin sidebar product version", () => {
    expect(PRODUCT_VERSION).toBe("0.9.9");
    expect(PRODUCT_VERSION).toBe(manifest.version);
    expect(PRODUCT_SLUG).toBe(manifest.name);
  });
});
