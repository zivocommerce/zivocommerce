import { describe, expect, it } from "vitest";
import { formatAdminToday, joinIntlDateParts } from "./formatAdminDate";

describe("joinIntlDateParts", () => {
  it("drops ICU space-only literals in Chinese dates", () => {
    expect(
      joinIntlDateParts([
        { type: "year", value: "2026" },
        { type: "literal", value: "年" },
        { type: "month", value: "9" },
        { type: "literal", value: "月" },
        { type: "day", value: "3" },
        { type: "literal", value: "日 " },
        { type: "weekday", value: "週四" },
      ]),
    ).toBe("2026年9月3日週四");
  });

  it("keeps Latin spacing", () => {
    expect(
      joinIntlDateParts([
        { type: "weekday", value: "Thu" },
        { type: "literal", value: ", " },
        { type: "month", value: "September" },
        { type: "literal", value: " " },
        { type: "day", value: "3" },
        { type: "literal", value: ", " },
        { type: "year", value: "2026" },
      ]),
    ).toBe("Thu, September 3, 2026");
  });
});

describe("formatAdminToday", () => {
  it("does not put a space between 日 and the weekday in zh", () => {
    expect(formatAdminToday("zh").label).not.toMatch(/日\s/);
  });
});
