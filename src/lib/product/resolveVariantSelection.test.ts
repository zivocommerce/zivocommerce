import { describe, expect, it } from "vitest";
import { resolveVariantSelection } from "./resolveVariantSelection";

const variants = [
  {
    id: "de-hk",
    attributes: { "zh-TW": { 行貨: "德國行貨", 倉庫: "香港倉" } },
  },
  {
    id: "de-cn",
    attributes: { "zh-TW": { 行貨: "德國行貨", 倉庫: "大陸倉" } },
  },
  {
    id: "ch-hk",
    attributes: { "zh-TW": { 行貨: "瑞士行貨", 倉庫: "香港倉" } },
  },
  {
    id: "ch-cn",
    attributes: { "zh-TW": { 行貨: "瑞士行貨", 倉庫: "大陸倉" } },
  },
];

describe("resolveVariantSelection", () => {
  it("keeps the other attribute when one axis changes", () => {
    const result = resolveVariantSelection(
      variants,
      { 行貨: "瑞士行貨", 倉庫: "香港倉" },
      "zh-TW",
    );
    expect(result.variant?.id).toBe("ch-hk");
    expect(result.attributes).toEqual({ 行貨: "瑞士行貨", 倉庫: "香港倉" });
  });

  it("fills a cleared later attribute instead of leaving the selection empty", () => {
    const result = resolveVariantSelection(
      variants,
      { 行貨: "瑞士行貨" },
      "zh-TW",
    );
    expect(result.variant?.id).toBe("ch-hk");
    expect(result.attributes.倉庫).toBe("香港倉");
  });
});
