export const COOKIE_CONSENT_CONFIG_KEYS = {
  enabled: "privacy.cookieConsent.enabled",
  copy: "privacy.cookieConsent.copy",
} as const;

export const COOKIE_CONSENT_PUBLIC_CONFIG_KEYS = [
  COOKIE_CONSENT_CONFIG_KEYS.enabled,
  COOKIE_CONSENT_CONFIG_KEYS.copy,
] as const;

export const COOKIE_FIELDS = ["title", "message", "accept"] as const;
export type CookieCopy = Record<(typeof COOKIE_FIELDS)[number], string>;
export type CookieTranslations = Record<string, Partial<CookieCopy>>;
export type CookieConsentConfig = {
  enabled: boolean;
  copy: CookieTranslations;
};

export function parseCookieConsentEnabledValue(
  value: string | null | undefined,
) {
  return value?.trim().toLowerCase() === "true";
}

// Persist only overrides. Keep disabled languages when editing the active ones.
export function cleanCookieTranslations(
  input: unknown,
  defaults: CookieTranslations = {},
): CookieTranslations {
  const result: CookieTranslations = {};
  if (!input || typeof input !== "object" || Array.isArray(input))
    return result;
  for (const [lang, fields] of Object.entries(input)) {
    if (
      !/^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(lang) ||
      !fields ||
      typeof fields !== "object" ||
      Array.isArray(fields)
    )
      continue;
    for (const field of COOKIE_FIELDS) {
      const value = fields[field];
      if (typeof value !== "string") continue;
      const text = value.trim();
      if (text && text !== defaults[lang]?.[field])
        (result[lang] ??= {})[field] = text;
    }
  }
  return result;
}

export function mergeCookieConsentConfig(
  values: Partial<Record<string, string | null | undefined>>,
): CookieConsentConfig {
  let copy: CookieTranslations = {};
  try {
    copy = cleanCookieTranslations(
      JSON.parse(values[COOKIE_CONSENT_CONFIG_KEYS.copy] || "{}"),
    );
  } catch {
    // A malformed translation must not change whether consent is required.
  }
  return {
    enabled: parseCookieConsentEnabledValue(
      values[COOKIE_CONSENT_CONFIG_KEYS.enabled],
    ),
    copy,
  };
}

export function resolveCookieCopy(
  defaults: CookieCopy,
  overrides: Partial<CookieCopy> | undefined,
  siteName: string,
): CookieCopy {
  const read = (key: keyof CookieCopy) =>
    overrides?.[key]?.trim() || defaults[key];
  const accept = read("accept").replaceAll("{siteName}", () => siteName);
  const render = (value: string) =>
    value.replace(/\{(siteName|accept)\}/g, (_, key) =>
      key === "siteName" ? siteName : accept,
    );
  return {
    title: render(read("title")),
    message: render(read("message")),
    accept,
  };
}
