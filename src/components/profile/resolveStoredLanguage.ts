import { getPrimaryContentLanguage } from "@/i18n/localeRegistry";

function firstAllowedLanguage(allowed: Set<string>): string {
  const primary = getPrimaryContentLanguage();
  if (allowed.has(primary)) return primary;
  const [first] = allowed;
  return first ?? primary;
}

/** Map profile value to a supported language code. */
export function resolveStoredLanguage(
  code: string | undefined | null,
  allowed: Set<string>,
): string {
  if (code && allowed.has(code)) return code;
  if (code === "zh" || code?.startsWith("zh")) {
    if (allowed.has("zh")) return "zh";
  }
  return firstAllowedLanguage(allowed);
}

export { firstAllowedLanguage };
