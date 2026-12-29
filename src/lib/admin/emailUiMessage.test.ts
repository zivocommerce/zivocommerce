import { describe, expect, it } from "vitest";
import { classifyEmailIssue } from "./emailUiMessage";

describe("classifyEmailIssue", () => {
  it("treats missing mailbox setup as not configured", () => {
    expect(classifyEmailIssue("SMTP is not configured")).toBe("notConfigured");
    expect(classifyEmailIssue("IMAP is disabled or unconfigured")).toBe(
      "notConfigured",
    );
    expect(
      classifyEmailIssue(
        "Could not find the function public.list_gen3_admin_outbox in the schema cache",
      ),
    ).toBe("notConfigured");
  });

  it("treats SMTP login failures as auth", () => {
    expect(classifyEmailIssue("SMTP authentication failed")).toBe("auth");
    expect(
      classifyEmailIssue("535 5.7.8 Username and Password not accepted"),
    ).toBe("auth");
  });

  it("leaves other failures unclassified", () => {
    expect(classifyEmailIssue("Failed to load emails")).toBeNull();
    expect(classifyEmailIssue("")).toBeNull();
  });
});
