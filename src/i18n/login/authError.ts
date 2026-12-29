import en from "./locales/en.json";
import zh from "./locales/zh.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import { localeToLang } from "@/i18n/localeRegistry";

const dictionaries: Record<string, Record<string, string>> = { en, zh, ja, ko };
export function loginCopy(locale: string) {
  return dictionaries[localeToLang(locale)] ?? en;
}

export function signInNotice(code?: string | null) {
  switch (code?.toUpperCase()) {
    case "BANNED_USER":
    case "USER_BANNED":
      return "disabled";
    case "EMAIL_NOT_VERIFIED":
    case "EMAIL_NOT_CONFIRMED":
    case "USER_NOT_CONFIRMED":
      return "verification";
  }
}

export function authErrorText(
  locale: string,
  error: { code?: string | null; status?: number },
  signIn = false,
) {
  const copy = loginCopy(locale);
  const code = error.code?.toUpperCase();
  if (error.status === 429 || code === "TOO_MANY_REQUESTS")
    return copy["SecretTriesUsedUp"];
  if (signInNotice(code) === "disabled") return copy["AccountIsClosed"];
  if (signInNotice(code) === "verification") return copy["ConfirmMailFirst"];
  if (
    code === "USER_ALREADY_EXISTS" ||
    code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
  )
    return copy["MailAlreadyRegistered"];
  if (
    code === "PASSWORD_POLICY" ||
    code === "PASSWORD_TOO_SHORT" ||
    code === "PASSWORD_TOO_LONG"
  )
    return copy["SecretRules"];
  if (
    signIn &&
    ([
      "INVALID_EMAIL_OR_PASSWORD",
      "INVALID_CREDENTIALS",
      "INVALID_PASSWORD",
      "USER_NOT_FOUND",
      "INVALID_EMAIL",
    ].includes(code ?? "") ||
      [400, 401, 403].includes(error.status ?? 0))
  )
    return copy["EnterDetailsMismatch"];
  return copy["ActionFailed"];
}
