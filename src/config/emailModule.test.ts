import { describe, expect, it } from "vitest";
import {
  orderMailIssue,
  parseEmailFlag,
  parseOrderEmailStatuses,
  ORDER_EMAIL_STATUS_OPTIONS,
} from "./emailModule";
import {
  getOrderEmailTemplate,
  renderOrderEmailTemplate,
} from "@/lib/kit/orderEmailTemplates";

describe("order mail settings", () => {
  it("requires explicit opt-in", () => {
    for (const value of [undefined, null, "", "false", "0"]) {
      expect(parseEmailFlag(value)).toBe(false);
    }
    expect(parseEmailFlag("true")).toBe(true);
    expect(parseEmailFlag("1")).toBe(true);
  });

  it("ignores obsolete options and honors an empty selection", () => {
    expect(parseOrderEmailStatuses('["REFUNDED","SHIPPED"]')).toEqual([
      "SHIPPED",
    ]);
    expect(parseOrderEmailStatuses("[]")).toEqual([]);
    expect(parseOrderEmailStatuses(null)).toEqual(["PROCESSING", "SHIPPED"]);
    expect(getOrderEmailTemplate("REFUNDED")).toBeNull();
    for (const status of ORDER_EMAIL_STATUS_OPTIONS) {
      expect(getOrderEmailTemplate(status)).not.toBeNull();
    }
  });
});

it("keeps the store name readable in the subject and safe in HTML", () => {
  const template = getOrderEmailTemplate("SHIPPED", "en")!;
  const mail = renderOrderEmailTemplate(template, {
    orderNumber: "123",
    siteName: "A & B <Shop>",
  });
  expect(mail.subject).toContain("A & B <Shop>");
  expect(mail.body).toContain("A &amp; B &lt;Shop&gt;");
});

describe("order email prerequisites", () => {
  const ready = {
    smtpHost: "mail.example.com",
    smtpUsername: "sender@example.com",
    smtpPort: "587",
    passwordConfigured: true,
    emailFromAddress: "",
    statuses: ["SHIPPED"],
  };
  it("accepts the default port, a saved password and the username as sender", () => {
    expect(orderMailIssue({ ...ready, smtpPort: "" })).toBeNull();
  });
  it("needs a sender address for a non-email SMTP login", () => {
    const settings = { ...ready, smtpUsername: "apikey" };
    expect(orderMailIssue(settings)).toBe("senderRequired");
    expect(
      orderMailIssue({ ...settings, emailFromAddress: "orders@example.com" }),
    ).toBeNull();
    expect(orderMailIssue({ ...ready, emailFromAddress: "invalid" })).toBe(
      "senderRequired",
    );
  });
  it("rejects incomplete credentials and invalid ports", () => {
    for (const invalid of [
      { smtpHost: " " },
      { smtpUsername: "" },
      { passwordConfigured: false },
      { smtpPort: "0" },
      { smtpPort: "65536" },
      { smtpPort: "5.5" },
    ]) {
      expect(orderMailIssue({ ...ready, ...invalid })).toBe("smtpIncomplete");
    }
  });
  it("requires a supported event", () => {
    expect(orderMailIssue({ ...ready, statuses: [] })).toBe("statusRequired");
    expect(orderMailIssue({ ...ready, statuses: ["REFUNDED"] })).toBe(
      "statusRequired",
    );
  });
});
