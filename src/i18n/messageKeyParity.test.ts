import { describe, expect, it } from "vitest";
import {
  MESSAGE_CATALOG_GROUPS,
  diffMessageKeys,
  flattenMessageKeys,
  loadCatalogJsonFiles,
} from "./messageKeyParity";

describe("flattenMessageKeys", () => {
  it("walks nested objects and treats arrays as leaves", () => {
    expect(
      flattenMessageKeys({
        a: { b: "x" },
        c: ["y"],
      }).sort(),
    ).toEqual(["a.b", "c"]);
  });
});

describe("message catalog key parity", () => {
  it.each(MESSAGE_CATALOG_GROUPS)(
    "$name JSON files share en.json keys",
    ({ dir, canonical }) => {
      const files = loadCatalogJsonFiles(dir);
      expect(files[canonical], `missing ${canonical} in ${dir}`).toBeTruthy();
      const base = files[canonical];
      expect(base.length).toBeGreaterThan(0);

      const mismatches: string[] = [];
      for (const [file, keys] of Object.entries(files)) {
        if (file === canonical) continue;
        const { missing, extra } = diffMessageKeys(base, keys);
        if (missing.length > 0 || extra.length > 0) {
          mismatches.push(
            `${file}: missing [${missing.join(", ")}] extra [${extra.join(", ")}]`,
          );
        }
      }
      expect(mismatches).toEqual([]);
    },
  );
});
