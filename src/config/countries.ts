import enCountries from "../i18n/locales/address/en.json";
import zhCountries from "../i18n/locales/address/zh.json";
import jaCountries from "../i18n/locales/address/ja.json";
import koCountries from "../i18n/locales/address/ko.json";

const countryTranslations: Record<string, Record<string, string>> = {
  en: enCountries.countries,
  zh: zhCountries.countries,
  ja: jaCountries.countries,
  ko: koCountries.countries,
};

/** Admin UI language for country list labels (independent of storefront locale). */
export type AdminCountryUiLang = "zh" | "en";

/** Admin country name language for Simplified Chinese catalog. */
const ADMIN_COUNTRY_LANG = "zh";

// Country/region master data (sorted alphabetically by English name)
export const SHIPPING_COUNTRIES = [
  { code: "AR", name: "Argentina", flag: "🇦🇷" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "AT", name: "Austria", flag: "🇦🇹" },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩" },
  { code: "BE", name: "Belgium", flag: "🇧🇪" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "BN", name: "Brunei", flag: "🇧🇳" },
  { code: "KH", name: "Cambodia", flag: "🇰🇭" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "CL", name: "Chile", flag: "🇨🇱" },
  { code: "CN", name: "China", flag: "🇨🇳" },
  { code: "CO", name: "Colombia", flag: "🇨🇴" },
  { code: "CZ", name: "Czech Republic", flag: "🇨🇿" },
  { code: "DK", name: "Denmark", flag: "🇩🇰" },
  { code: "EG", name: "Egypt", flag: "🇪🇬" },
  { code: "FI", name: "Finland", flag: "🇫🇮" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "GR", name: "Greece", flag: "🇬🇷" },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰" },
  { code: "HU", name: "Hungary", flag: "🇭🇺" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩" },
  { code: "IE", name: "Ireland", flag: "🇮🇪" },
  { code: "IL", name: "Israel", flag: "🇮🇱" },
  { code: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "KZ", name: "Kazakhstan", flag: "🇰🇿" },
  { code: "LA", name: "Laos", flag: "🇱🇦" },
  { code: "MO", name: "Macao", flag: "🇲🇴" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾" },
  { code: "MX", name: "Mexico", flag: "🇲🇽" },
  { code: "MN", name: "Mongolia", flag: "🇲🇳" },
  { code: "MM", name: "Myanmar", flag: "🇲🇲" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿" },
  { code: "NO", name: "Norway", flag: "🇳🇴" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰" },
  { code: "PH", name: "Philippines", flag: "🇵🇭" },
  { code: "PL", name: "Poland", flag: "🇵🇱" },
  { code: "PT", name: "Portugal", flag: "🇵🇹" },
  { code: "QA", name: "Qatar", flag: "🇶🇦" },
  { code: "RO", name: "Romania", flag: "🇷🇴" },
  { code: "RU", name: "Russia", flag: "🇷🇺" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦" },
  { code: "KR", name: "South Korea", flag: "🇰🇷" },
  { code: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "LK", name: "Sri Lanka", flag: "🇱🇰" },
  { code: "SE", name: "Sweden", flag: "🇸🇪" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭" },
  { code: "TW", name: "Taiwan", flag: "🇨🇳" },
  { code: "TH", name: "Thailand", flag: "🇹🇭" },
  { code: "TR", name: "Turkey", flag: "🇹🇷" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "VN", name: "Vietnam", flag: "🇻🇳" },
];

export const SHIPPING_COUNTRY_CODES = SHIPPING_COUNTRIES.map(
  (country) => country.code,
);

export const SHIPPING_COUNTRY_CODE_SET = new Set<string>(
  SHIPPING_COUNTRY_CODES,
);

function filterShippingCountries(
  allowedCodes?: string[] | null,
  extraCodes: string[] = [],
) {
  if (!allowedCodes || allowedCodes.length === 0) {
    return SHIPPING_COUNTRIES;
  }
  const allowed = new Set([
    ...allowedCodes.map((code) => code.trim().toUpperCase()),
    ...extraCodes.map((code) => code.trim().toUpperCase()),
  ]);
  return SHIPPING_COUNTRIES.filter((country) => allowed.has(country.code));
}

// Resolve display name for a country (based on current locale)
export const getCountryName = (code: string, language: string): string => {
  const country = SHIPPING_COUNTRIES.find((c) => c.code === code);
  if (!country) return code;

  const translations = countryTranslations[language] || countryTranslations.en;
  return translations[country.code] || country.name;
};

// Country options for admin shipping templates / pickers.
export const getCountryOptionsForAdmin = (
  allowedCodes?: string[] | null,
  extraCodes: string[] = [],
  uiLang: AdminCountryUiLang = "zh",
) => {
  const zhTranslations = countryTranslations[ADMIN_COUNTRY_LANG];
  return filterShippingCountries(allowedCodes, extraCodes).map((country) => {
    if (uiLang === "en") {
      return {
        value: country.code,
        label: `${country.name} (${country.code})`,
      };
    }
    const zhName = zhTranslations[country.code];
    return {
      value: country.code,
      label: zhName
        ? `${zhName}（${country.name} · ${country.code}）`
        : `${country.name} (${country.code})`,
    };
  });
};

/** Admin checkbox list label; follows admin UI language. */
export const getShippingCountryAdminLabel = (
  country: {
    code: string;
    name: string;
    flag: string;
  },
  uiLang: AdminCountryUiLang = "zh",
): string => {
  if (uiLang === "en") {
    return `${country.flag} ${country.name} (${country.code})`;
  }
  const zhName = countryTranslations[ADMIN_COUNTRY_LANG][country.code];
  if (zhName) {
    return `${country.flag} ${zhName}（${country.name} · ${country.code}）`;
  }
  return `${country.flag} ${country.name} (${country.code})`;
};

// Country option list (English + current locale) for address forms
export const getCountryOptionsWithTranslation = (
  language: string,
  allowedCodes?: string[] | null,
  extraCodes: string[] = [],
) => {
  const translations = countryTranslations[language] || countryTranslations.en;
  return filterShippingCountries(allowedCodes, extraCodes).map((country) => {
    const translatedName = translations[country.code];
    return {
      value: country.code,
      label:
        translatedName && translatedName !== country.name
          ? `${country.name} (${translatedName})`
          : country.name,
    };
  });
};
