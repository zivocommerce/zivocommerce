import { beforeEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site.config";
import { DEFAULT_URL_LOCALE, localizedPath } from "@/i18n/localizedPath";
import { peekLoginReturnPath, saveAuthRedirectPath } from "./requireAuth";

const otherLocale = siteConfig.locales.find(
  (locale) => locale !== DEFAULT_URL_LOCALE,
)!;

describe("peekLoginReturnPath", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  it("accepts unprefixed default-locale checkout paths", () => {
    saveAuthRedirectPath("/checkout");
    expect(peekLoginReturnPath(DEFAULT_URL_LOCALE)).toEqual({
      destination: "/checkout",
      hasSavedReturn: true,
    });
  });

  it("normalizes prefixed default-locale storage", () => {
    saveAuthRedirectPath(`/${DEFAULT_URL_LOCALE}/checkout`);
    expect(peekLoginReturnPath(DEFAULT_URL_LOCALE)).toEqual({
      destination: "/checkout",
      hasSavedReturn: true,
    });
  });

  it("keeps prefixed paths for non-default locales", () => {
    saveAuthRedirectPath(`/${otherLocale}/checkout`);
    expect(peekLoginReturnPath(otherLocale)).toEqual({
      destination: `/${otherLocale}/checkout`,
      hasSavedReturn: true,
    });
  });

  it("falls back to profile when nothing is saved", () => {
    expect(peekLoginReturnPath(DEFAULT_URL_LOCALE)).toEqual({
      destination: localizedPath(DEFAULT_URL_LOCALE, "/profile"),
      hasSavedReturn: false,
    });
    expect(peekLoginReturnPath(otherLocale)).toEqual({
      destination: localizedPath(otherLocale, "/profile"),
      hasSavedReturn: false,
    });
  });
});
