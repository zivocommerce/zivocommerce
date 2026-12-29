import { describe, expect, it } from "vitest";
import { pickCheckoutAddress } from "./pickCheckoutAddress";

const us = {
  id: "us",
  country: "US",
  isDefaultShipping: true,
  isDefaultBilling: true,
};
const cn = {
  id: "cn",
  country: "CN",
  isDefaultShipping: false,
  isDefaultBilling: false,
};

describe("pickCheckoutAddress", () => {
  it("keeps the default US address when the US is still allowed", () => {
    expect(
      pickCheckoutAddress([us, cn], {
        allowedCodes: ["US", "CN"],
        role: "shipping",
      })?.id,
    ).toBe("us");
  });

  it("selects a still-shippable address when the default country was turned off", () => {
    expect(
      pickCheckoutAddress([us, cn], {
        allowedCodes: ["CN", "HK"],
        role: "shipping",
      })?.id,
    ).toBe("cn");
  });

  it("still selects the only address so checkout can show an out-of-range warning", () => {
    expect(
      pickCheckoutAddress([us], {
        allowedCodes: ["CN", "HK"],
        role: "shipping",
      })?.id,
    ).toBe("us");
  });
});
