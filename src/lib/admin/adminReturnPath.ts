export const ADMIN_RETURN_PATH_HEADER = "x-admin-return-path";

export function parseAdminReturnPath(
  value: string | null | undefined,
): string | null {
  if (
    !value ||
    !/^\/admin(?:[/?]|$)/.test(value) ||
    /[\\\u0000-\u001f\u007f]/.test(value)
  )
    return null;
  const url = new URL(value, "https://return.invalid");
  if (
    url.origin !== "https://return.invalid" ||
    !/^\/admin(?:\/|$)/.test(url.pathname)
  )
    return null;
  return url.pathname + url.search;
}
