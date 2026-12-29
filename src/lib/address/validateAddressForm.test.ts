import { describe, expect, it } from "vitest";
import {
  addressFormToCheckoutAddress,
  isValidAddressPhone,
  isValidAddressPostal,
  validateAddressForm,
} from "./validateAddressForm";

const complete = {
  firstName: "Ada",
  lastName: "Lovelace",
  phoneNumber: "+44 7700 900123",
  country: "GB",
  province: "England",
  city: "London",
  district: "",
  addressLine1: "10 Downing Street",
  addressLine2: "",
  postalCode: "SW1A 2AA",
  label: "Home",
};

describe("isValidAddressPhone", () => {
  it("accepts common international shapes", () => {
    expect(isValidAddressPhone("+852 9123 4567")).toBe(true);
    expect(isValidAddressPhone("(415) 555-0133")).toBe(true);
    expect(isValidAddressPhone("09123456789")).toBe(true);
  });

  it("rejects too few digits or letters", () => {
    expect(isValidAddressPhone("12345")).toBe(false);
    expect(isValidAddressPhone("call me")).toBe(false);
    expect(isValidAddressPhone("   ")).toBe(false);
  });
});

describe("isValidAddressPostal", () => {
  it("allows empty and common codes", () => {
    expect(isValidAddressPostal("")).toBe(true);
    expect(isValidAddressPostal("100-0001")).toBe(true);
    expect(isValidAddressPostal("90210")).toBe(true);
  });

  it("rejects punctuation other than space or hyphen", () => {
    expect(isValidAddressPostal("SW1A/2AA")).toBe(false);
  });
});

describe("validateAddressForm", () => {
  it("passes a complete address", () => {
    expect(validateAddressForm(complete)).toEqual({});
  });

  it("treats whitespace-only required fields as missing", () => {
    const errors = validateAddressForm({
      ...complete,
      firstName: "  ",
      city: "\t",
    });
    expect(errors.firstName).toBe("required");
    expect(errors.city).toBe("required");
  });

  it("flags a phone that is present but not a number", () => {
    expect(
      validateAddressForm({ ...complete, phoneNumber: "n/a" }).phoneNumber,
    ).toBe("phone");
  });

  it("rejects a country outside the allowed list", () => {
    expect(
      validateAddressForm(complete, { allowedCountryCodes: ["US", "CA"] })
        .country,
    ).toBe("required");
  });
});

describe("addressFormToCheckoutAddress", () => {
  it("maps profile fields and joins extra street lines", () => {
    expect(
      addressFormToCheckoutAddress({
        ...complete,
        addressLine2: "Westminster",
        district: "City of Westminster",
      }),
    ).toEqual({
      firstName: "Ada",
      lastName: "Lovelace",
      phone: "+44 7700 900123",
      address: "10 Downing Street, Westminster, City of Westminster",
      city: "London",
      state: "England",
      zipCode: "SW1A 2AA",
      country: "GB",
    });
  });
});
