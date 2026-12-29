import { describe, expect, it } from "vitest";
import { sortEmailRows } from "./sortEmailRows";

describe("sortEmailRows", () => {
  it("orders inbox by the message date, newest first", () => {
    const rows = sortEmailRows(
      [
        {
          id: "old-import",
          receivedAt: "2026-11-16T08:00:00.000Z",
          createdAt: "2026-11-19T02:00:00.000Z",
        },
        {
          id: "newer-mail",
          receivedAt: "2026-11-18T08:00:00.000Z",
          createdAt: "2026-11-19T01:00:00.000Z",
        },
      ],
      "INBOUND",
    );
    expect(rows.map((row) => row.id)).toEqual(["newer-mail", "old-import"]);
  });

  it("orders the outbox by send time", () => {
    const rows = sortEmailRows(
      [
        { id: "early", sentAt: "2026-11-16T08:00:00.000Z" },
        { id: "late", sentAt: "2026-11-18T08:00:00.000Z" },
      ],
      "OUTBOUND",
    );
    expect(rows.map((row) => row.id)).toEqual(["late", "early"]);
  });
});
