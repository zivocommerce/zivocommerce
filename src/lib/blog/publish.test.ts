import { describe, expect, it } from "vitest";
import { isBlogPublishedAtReached } from "./publish";

describe("isBlogPublishedAtReached", () => {
  const at = new Date("2026-06-01T00:00:00.000Z");

  it("includes posts whose publish time has arrived", () => {
    expect(isBlogPublishedAtReached("2026-05-01T00:00:00.000Z", at)).toBe(true);
    expect(isBlogPublishedAtReached("2026-06-01T00:00:00.000Z", at)).toBe(true);
  });

  it("hides scheduled posts and rows with no publish time", () => {
    expect(isBlogPublishedAtReached("2026-07-01T00:00:00.000Z", at)).toBe(
      false,
    );
    expect(isBlogPublishedAtReached(null, at)).toBe(false);
    expect(isBlogPublishedAtReached("not-a-date", at)).toBe(false);
  });
});
