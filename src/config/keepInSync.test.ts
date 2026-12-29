import { describe, expect, it } from "vitest";
import { CONTENT_LANGUAGE_CODES } from "@/lib/kit/contentLanguages";
import { PUBLIC_SYSTEM_CONFIG_KEYS as SHARED_PUBLIC_KEYS } from "@/lib/kit/publicSystemConfigKeys";
import { SHIPPING_COUNTRY_CODES as SHARED_SHIPPING_CODES } from "@/lib/kit/shippingCountriesConfig";
import { VISITOR_EVENT_TYPES as SHARED_VISITOR_EVENT_TYPES } from "@/lib/kit/visitorTracking";
import { SHIPPING_COUNTRIES } from "./countries";
import { PUBLIC_SYSTEM_CONFIG_KEYS } from "./publicSystemConfigKeys";
import { VISITOR_EVENT_TYPES } from "./visitorTracking";
import { LOCALE_DEFINITIONS } from "@/i18n/localeRegistry";

describe("frontend / shared keep-in-sync catalogs", () => {
  it("public SystemConfig allowlist matches the shared copy", () => {
    expect([...PUBLIC_SYSTEM_CONFIG_KEYS].sort()).toEqual(
      [...SHARED_PUBLIC_KEYS].sort(),
    );
  });

  it("shipping country codes match the shared catalog", () => {
    expect(SHIPPING_COUNTRIES.map((country) => country.code)).toEqual([
      ...SHARED_SHIPPING_CODES,
    ]);
  });

  it("content language codes match locale registry langs", () => {
    expect([...CONTENT_LANGUAGE_CODES]).toEqual(
      LOCALE_DEFINITIONS.map((locale) => locale.lang),
    );
  });

  it("visitor event types match the shared allowlist", () => {
    expect([...VISITOR_EVENT_TYPES]).toEqual([...SHARED_VISITOR_EVENT_TYPES]);
  });
});
