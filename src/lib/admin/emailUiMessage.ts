export type EmailUiIssue = "notConfigured" | "auth";

/** Classify raw mailbox/SMTP errors so the admin UI can show a short message. */
export function classifyEmailIssue(message: string): EmailUiIssue | null {
  const text = message.trim().toLowerCase();
  if (!text) return null;
  if (
    text.includes("not configured") ||
    text.includes("unconfigured") ||
    text.includes("could not find the function") ||
    text.includes("schema cache") ||
    text.includes("pgrst202")
  ) {
    return "notConfigured";
  }
  if (
    text.includes("535") ||
    text.includes("invalid login") ||
    text.includes("authentication failed") ||
    text.includes("eauth")
  ) {
    return "auth";
  }
  return null;
}
