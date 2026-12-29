import { describe, expect, it } from "vitest";
import { formatVisitorDisplay } from "./analyticsLabels";

const t = (key: string, values?: Record<string, string | number>) => {
  if (key === "analytics.visitor.guest") return "游客";
  if (key === "analytics.visitor.guestWithId") return `游客 #${values?.id}`;
  if (key === "analytics.visitor.loggedIn") return "已登录";
  return key;
};

describe("formatVisitorDisplay", () => {
  it("shows the account email for a signed-in visitor", () => {
    expect(
      formatVisitorDisplay(
        {
          visitorId: "11111111-2222-4333-8444-555555555555",
          linkedOwner: "user_internal_id_000000000000001",
          linkedEmail: "shopper@example.com",
        },
        new Map(),
        t,
      ),
    ).toBe("shopper@example.com");
  });

  it("does not fall back to the internal user id", () => {
    expect(
      formatVisitorDisplay(
        {
          visitorId: "11111111-2222-4333-8444-555555555555",
          linkedOwner: "user_internal_id_000000000000001",
        },
        new Map([
          [
            "user_internal_id_000000000000001",
            "user_internal_id_000000000000001",
          ],
        ]),
        t,
      ),
    ).toBe("已登录");
  });

  it("keeps the short guest label for anonymous visitors", () => {
    expect(
      formatVisitorDisplay(
        { visitorId: "11111111-2222-4333-8444-555555555555" },
        new Map(),
        t,
      ),
    ).toBe("游客 #111111");
  });
});
