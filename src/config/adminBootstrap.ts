export {
  PASSWORD_MIN_LENGTH as BOOTSTRAP_PASSWORD_MIN_LENGTH,
  isValidNewPassword as isBootstrapPasswordPolicyValid,
} from "./passwordPolicy";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeBootstrapEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isBootstrapEmailValid(email: string): boolean {
  const normalized = normalizeBootstrapEmail(email);
  return Boolean(normalized && EMAIL_PATTERN.test(normalized));
}

/** The proxy removes the installed locale prefix before checking this path. */
export function isBootstrapAllowlistedPath(pagePath: string): boolean {
  return pagePath.split("/").filter(Boolean)[0] === "setup";
}
