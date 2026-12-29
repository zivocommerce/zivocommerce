import { describe, expect, it } from "vitest";
import { formatAddressDisplay } from "./formatAddressDisplay";

describe("formatAddressDisplay", () => {
  it("formats street, locality, and country lines", () => {
    expect(
      formatAddressDisplay(
        {
          addressLine1: "10 Downing Street",
          addressLine2: "Westminster",
          district: "Longhua",
          city: "Shenzhen",
          province: "Guangdong",
          country: "CN",
          postalCode: "518000",
        },
        "China",
      ),
    ).toEqual({
      street: "10 Downing Street, Westminster",
      locality: "Longhua, Shenzhen, Guangdong",
      countryLine: "China · 518000",
    });
  });
});
