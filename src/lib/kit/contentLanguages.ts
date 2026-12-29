import { LOCALE_DEFINITIONS } from "./localeConfig";

/** Content language codes (BlogPost.language, etc.) for every known locale. */
export const CONTENT_LANGUAGE_CODES: readonly string[] = LOCALE_DEFINITIONS.map(
  (d) => d.lang,
);

export const CONTENT_LANGUAGE_SET = new Set<string>(CONTENT_LANGUAGE_CODES);
