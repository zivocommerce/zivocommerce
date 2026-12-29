/**
 * Frontend UI message catalog (shop + bill).
 *
 * Webpack needs static imports; this file is the single place that wires packs.
 * Installed locales from site.config / localeRegistry are validated at module load —
 * adding a language = registry + site.config + JSON files + one entry here.
 */
import {
  FALLBACK_LANGUAGES,
  getInstalledLocaleDefinitions,
  pickByLanguage,
} from "@/i18n/localeRegistry";

import shopEn from "./locales/frontend/default/shop/en.json";
import shopZh from "./locales/frontend/default/shop/zh.json";
import shopJa from "./locales/frontend/default/shop/ja.json";
import shopKo from "./locales/frontend/default/shop/ko.json";

import billEn from "./locales/frontend/default/bill/en.json";
import billZh from "./locales/frontend/default/bill/zh.json";
import billJa from "./locales/frontend/default/bill/ja.json";
import billKo from "./locales/frontend/default/bill/ko.json";

const SHOP_BY_LANG: Record<string, unknown> = {
  en: shopEn,
  zh: shopZh,
  ja: shopJa,
  ko: shopKo,
};

const BILL_BY_LANG: Record<string, unknown> = {
  en: billEn,
  zh: billZh,
  ja: billJa,
  ko: billKo,
};

function assertInstalledHaveMessagePacks(): void {
  const missing: string[] = [];
  for (const def of getInstalledLocaleDefinitions()) {
    if (!SHOP_BY_LANG[def.lang] || !BILL_BY_LANG[def.lang]) {
      missing.push(`${def.url}→${def.lang}`);
    }
  }
  for (const lang of FALLBACK_LANGUAGES) {
    if (!SHOP_BY_LANG[lang] || !BILL_BY_LANG[lang]) {
      missing.push(`fallback ${lang}`);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing shop/bill message packs for: ${missing.join(", ")}. Add JSON under the frontend shop/bill locale directories and register in frontendMessageCatalog.ts.`,
    );
  }
}

assertInstalledHaveMessagePacks();

export function getShopMessages(lang: string): unknown {
  return pickByLanguage(SHOP_BY_LANG, lang);
}

export function getBillMessages(lang: string): unknown {
  return pickByLanguage(BILL_BY_LANG, lang);
}

/** Lang codes that have shop+bill packs registered in this catalog. */
export function getCatalogLanguageCodes(): string[] {
  return Object.keys(SHOP_BY_LANG).filter((lang) => BILL_BY_LANG[lang] != null);
}
