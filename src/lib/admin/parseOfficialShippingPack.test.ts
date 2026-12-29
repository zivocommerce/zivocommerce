import { describe, expect, it } from "vitest";
import {
  normalizeOfficialSkus,
  officialShippingPackSelectionCount,
  parseOfficialShippingPack,
} from "./parseOfficialShippingPack";

describe("parseOfficialShippingPack", () => {
  it("rejects a bare template array", () => {
    const pack = parseOfficialShippingPack([{ name: "Flat $20" }]);
    expect(pack.templates).toEqual([]);
    expect(pack.pickupEnabled).toBe(false);
    expect(pack.pickupPoints).toEqual([]);
  });

  it("reads templates plus pickup points", () => {
    const pack = parseOfficialShippingPack({
      pickupEnabled: true,
      templates: [{ name: "Flat $20" }],
      pickupPoints: [
        { name: "Showroom", country: "HK", addressLine1: "1 Road" },
      ],
    });
    expect(pack.pickupEnabled).toBe(true);
    expect(pack.templates[0]?.name).toBe("Flat $20");
    expect(pack.pickupPoints).toHaveLength(1);
    expect(
      officialShippingPackSelectionCount({
        pickupEnabled: true,
        templates: [{ name: "Flat $20" }],
        pickupPoints: [{ name: "Showroom" }],
      }),
    ).toBe(2);
  });

  it("keeps only unique trimmed string SKUs", () => {
    expect(normalizeOfficialSkus(["  A  ", 123, "", "A", "B"])).toEqual([
      "A",
      "B",
    ]);
    const pack = parseOfficialShippingPack({
      templates: [{ name: "Flat $20", skus: ["  A  ", 123, "A"] }],
    });
    expect(pack.templates[0]?.skus).toEqual(["A"]);
  });
});
