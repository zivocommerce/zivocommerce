import { expect, it } from "vitest";
import { getCatalogLanguageCodes } from "./frontendMessageCatalog";
import {
  getDefaultEnabledLocales,
  sanitizeEnabledLocales,
} from "@/config/storefrontLocales";
import { ADMIN_UI_LANGS, resolveAdminUiLang } from "@/lib/admin/adminUiLocale";
import { resolveOrderEmailLocale } from "@/lib/kit/orderEmailLocale";

it("keeps storefront and admin languages independent", () => {
  expect(getDefaultEnabledLocales()).toEqual(["en"]);
  expect(getCatalogLanguageCodes()).toEqual(["en", "zh", "ja", "ko"]);
  expect(ADMIN_UI_LANGS).toEqual(["en", "zh"]);
});

it("filters unknown locales and maps Chinese language tags", () => {
  expect(sanitizeEnabledLocales(["hk", "cn", "de", "fr", "es", "jp"])).toEqual([
    "en",
    "cn",
    "jp",
  ]);
  expect(resolveAdminUiLang("zh-TW", "en")).toBe("zh");
  expect(resolveOrderEmailLocale("zh-TW")).toBe("cn");
  expect(resolveOrderEmailLocale("hk")).toBe("en");
});
