export type MailRequest = {
  action: "signup" | "resend" | "forgot";
  email: string;
  callbackURL: string;
  locale: string;
  password?: string;
};
export async function requestAuthMail(body: MailRequest): Promise<{
  error?: { code?: string; status: number; retryAfter?: number };
  signedUp?: boolean;
}> {
  const res = await fetch("/api/gen3/auth-mail", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok)
    return {
      error: {
        status: res.status,
        code: result.code,
        retryAfter: result.retryAfter,
      },
    };
  if (result.ok !== true) throw new Error("Invalid mail response");
  return result;
}
