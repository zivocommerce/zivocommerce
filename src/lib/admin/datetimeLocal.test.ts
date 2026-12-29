import { afterEach, expect, it } from "vitest";
import { setDefaultAdminTimeZone } from "../site/siteTimezone";
import { formatAdminDate } from "./formatAdminDate";
import {
  toDatetimeLocal,
  fromDatetimeLocal,
  storeInputDate,
} from "./datetimeLocal";
import { applyDurationPreset } from "@/utils/adminDateRange";

afterEach(() => setDefaultAdminTimeZone("UTC"));

it("shows the same instant on different store dates and preserves the UTC instant", () => {
  const instant = "2026-12-16T16:30:00.000Z";
  setDefaultAdminTimeZone("Asia/Shanghai");
  expect(toDatetimeLocal(instant)).toBe("2026-12-17T00:30");
  expect(formatAdminDate(instant, "zh")).toContain("17");
  expect(fromDatetimeLocal("2026-12-17T00:30")).toBe(instant);
  setDefaultAdminTimeZone("America/New_York");
  expect(toDatetimeLocal(instant)).toBe("2026-12-16T11:30");
  expect(fromDatetimeLocal("2026-12-16T11:30")).toBe(instant);
});
it("handles summer offsets and rejects wall times skipped during DST", () => {
  setDefaultAdminTimeZone("America/New_York");
  expect(fromDatetimeLocal("2026-07-01T09:00")).toBe(
    "2026-07-01T13:00:00.000Z",
  );
  expect(storeInputDate("2026-03-08T02:30").getTime()).toBeNaN();
  expect(
    applyDurationPreset("2026-02-10T09:00", {
      id: "1m",
      label: "1 month",
      months: 1,
    }).end,
  ).toBe("2026-03-10T09:00");
});
