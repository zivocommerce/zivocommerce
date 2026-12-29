import { beforeEach, describe, expect, it, vi } from "vitest";
import { assignGen3ShippingTemplate } from "@/lib/shipping/gen3Shipping";
import { batchAssignVariantShippingTemplate } from "./batchAssignVariantShippingTemplate";

vi.mock("@/lib/shipping/gen3Shipping", () => ({
  assignGen3ShippingTemplate: vi.fn(),
}));

const assign = vi.mocked(assignGen3ShippingTemplate);

describe("batchAssignVariantShippingTemplate", () => {
  beforeEach(() => {
    assign.mockReset();
    vi.restoreAllMocks();
  });

  it("assigns unique variants using the Gen 3 RPC", async () => {
    assign.mockResolvedValue(2);

    await expect(
      batchAssignVariantShippingTemplate(["a", "b", "a", ""], "template"),
    ).resolves.toEqual({ succeeded: 2, failed: 0 });
    expect(assign).toHaveBeenCalledExactlyOnceWith(["a", "b"], "template");
  });

  it("preserves successful assignments if a variant becomes unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const conflict = { code: "PT409" };
    assign
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce(1)
      .mockRejectedValueOnce(conflict);

    await expect(
      batchAssignVariantShippingTemplate(["active", "unavailable"], "template"),
    ).resolves.toEqual({ succeeded: 1, failed: 1 });
    expect(assign).toHaveBeenNthCalledWith(2, ["active"], "template");
    expect(assign).toHaveBeenNthCalledWith(3, ["unavailable"], "template");
  });
});
