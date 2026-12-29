"use client";

import { useId, useState } from "react";

type Field = "email" | "password" | "confirm";

export function authField(
  error: { code?: string | null; status?: number },
  signIn = false,
): Field | undefined {
  if (error.status === 429) return;
  const code = error.code?.toUpperCase() ?? "";
  if (
    [
      "INVALID_EMAIL",
      "USER_ALREADY_EXISTS",
      "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    ].includes(code)
  )
    return "email";
  if (
    [
      "PASSWORD_POLICY",
      "PASSWORD_TOO_SHORT",
      "PASSWORD_TOO_LONG",
      "INVALID_PASSWORD",
      "INVALID_EMAIL_OR_PASSWORD",
      "INVALID_CREDENTIALS",
      "USER_NOT_FOUND",
    ].includes(code) ||
    (signIn && [400, 401].includes(error.status ?? 0))
  )
    return "password";
}

export function useAuthFeedback() {
  const id = useId();
  const [error, setError] = useState<{ message: string; field?: Field }>();
  function note(message: string, form?: HTMLFormElement, field?: Field) {
    setError({ message, field });
    const input = field && form?.elements.namedItem(field);
    if (input instanceof HTMLInputElement) input.focus();
  }
  function clear() {
    setError(undefined);
  }
  function attributes(field: Field) {
    return error?.field === field
      ? { "aria-invalid": true as const, "aria-describedby": id }
      : {};
  }
  function hint(field?: Field) {
    return error && error.field === field ? (
      <span className="zivo-signin-notice" role="alert" id={id}>
        {error.message}
      </span>
    ) : null;
  }
  return { note, clear, attributes, hint };
}
