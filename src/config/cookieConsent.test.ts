import { describe, expect, it } from "vitest";
import { getShopMessages } from "@/i18n/frontendMessageCatalog";
import {
  getInstalledLocaleDefinitions,
  localeToLang,
} from "@/i18n/localeRegistry";
import { PUBLIC_SYSTEM_CONFIG_KEYS } from "./publicSystemConfigKeys";
import { PUBLIC_SYSTEM_CONFIG_KEY_SET } from "@/lib/kit/publicSystemConfigKeys";
import {
  COOKIE_CONSENT_CONFIG_KEYS as keys,
  cleanCookieTranslations,
  mergeCookieConsentConfig,
  resolveCookieCopy,
} from "./cookieConsent";

function defaults(lang: string) {
  const privacy = (
    getShopMessages(lang) as {
      privacy: { heading: string; note: string; allow: string };
    }
  ).privacy;
  return {
    title: privacy.heading,
    message: privacy.note,
    accept: privacy.allow,
  };
}

describe("localized cookie dialog", () => {
  it.each(getInstalledLocaleDefinitions())(
    "uses $lang for /$url and resolves the store and button names",
    ({ lang, url }) => {
      const overrides = mergeCookieConsentConfig({
        [keys.copy]: JSON.stringify({ [lang]: { accept: "OK!" } }),
      }).copy;
      const text = resolveCookieCopy(
        defaults(lang),
        overrides[localeToLang(url)],
        "Test Store",
      );
      expect(text.title).toContain("Test Store");
      expect(text.message).toContain("OK!");
      expect(text.accept).toBe("OK!");
    },
  );
  it("falls back field by field without borrowing another language's custom copy", () => {
    const copy = cleanCookieTranslations({
      en: { title: "Sale" },
      zh: { message: " Updated\ntext ", accept: " " },
    });
    const zh = resolveCookieCopy(defaults("zh"), copy.zh, "Demo");
    expect(zh.title).not.toContain("Sale");
    expect(zh.message).toBe("Updated\ntext");
    expect(zh.accept).toBe(defaults("zh").accept);
  });
  it("keeps disabled languages when resetting the edited language", () => {
    const stored = cleanCookieTranslations(
      { en: defaults("en"), ja: { title: "Saved" }, ko: { accept: " " } },
      { en: defaults("en") },
    );
    expect(stored).toEqual({ ja: { title: "Saved" } });
  });
  it("ignores malformed translations independently of the saved analytics gate", () => {
    for (const invalid of ["{", "null", "[]", '{"zh":{"accept":123}}']) {
      expect(
        mergeCookieConsentConfig({
          [keys.enabled]: "true",
          [keys.copy]: invalid,
        }),
      ).toEqual({ enabled: true, copy: {} });
    }
    expect(mergeCookieConsentConfig({})).toEqual({ enabled: false, copy: {} });
  });
  it("exposes the same settings in both public key lists", () => {
    for (const key of Object.values(keys)) {
      expect(PUBLIC_SYSTEM_CONFIG_KEYS).toContain(key);
      expect(PUBLIC_SYSTEM_CONFIG_KEY_SET.has(key)).toBe(true);
    }
  });
});
