import { describe, expect, it } from "vitest";
import { getEventDetail } from "./analyticsEventTree";

describe("getEventDetail", () => {
  it("shows slug, variant, and destination for external clicks", () => {
    expect(
      getEventDetail({
        id: "1",
        visitorId: "v",
        eventType: "EXTERNAL_CLICK",
        occurredAt: "2026-09-20T00:00:00.000Z",
        productSlug: "sample-partner-product",
        metadata: {
          variantLabel: "Black / L",
          href: "https://partner.example/sample-product",
        },
      }),
    ).toBe(
      "sample-partner-product · Black / L · https://partner.example/sample-product",
    );
  });
});
