import { describe, expect, it } from "vitest";
import { buildVisitorDailyStatWrites } from "./aggregateVisitorStats";
import type { VisitorEvent } from "./fetchAnalytics";

type EventInput = Pick<VisitorEvent, "eventType" | "visitorId" | "occurredAt"> &
  Partial<
    Pick<
      VisitorEvent,
      "path" | "locale" | "productSlug" | "searchQuery" | "metadata"
    >
  >;

function event(partial: EventInput): VisitorEvent {
  return {
    id: "1",
    visitorId: partial.visitorId,
    eventType: partial.eventType,
    occurredAt: partial.occurredAt,
    path: partial.path ?? null,
    locale: partial.locale ?? null,
    productSlug: partial.productSlug ?? null,
    searchQuery: partial.searchQuery ?? null,
    metadata: partial.metadata ?? null,
    createdAt: partial.occurredAt,
    updatedAt: partial.occurredAt,
  } as VisitorEvent;
}

describe("buildVisitorDailyStatWrites locale dimensions", () => {
  it("writes OVERALL ALL + per-locale and prefixes catalog dims", () => {
    const { writes } = buildVisitorDailyStatWrites(
      [
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v1",
          occurredAt: "2026-07-27T12:00:00.000Z",
          path: "/jp/product/sku-1",
          locale: "jp",
        }),
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v2",
          occurredAt: "2026-07-27T13:00:00.000Z",
          path: "/en/blog",
          locale: "en",
        }),
        event({
          eventType: "SEARCH",
          visitorId: "v1",
          occurredAt: "2026-07-27T14:00:00.000Z",
          path: "/jp/search/sample",
          locale: "jp",
          searchQuery: "sample",
        }),
      ],
      "2026-07-27",
      "UTC",
    );

    const keys = writes.map((w) => `${w.dimension}#${w.dimensionValue}`);
    expect(keys).toContain("OVERALL#ALL");
    expect(keys).toContain("OVERALL#jp");
    expect(keys).toContain("OVERALL#en");
    expect(keys).toContain("PRODUCT#jp:sku-1");
    expect(keys).toContain("BLOG#en:__list__");
    expect(keys).toContain("SEARCH#jp:sample");

    const overallAll = writes.find(
      (w) => w.dimension === "OVERALL" && w.dimensionValue === "ALL",
    );
    expect(overallAll?.bucket.pageViews).toBe(2);
    expect(overallAll?.bucket.searches).toBe(1);
    expect(overallAll?.bucket.visitors.size).toBe(2);
  });

  it("counts EXTERNAL_CLICK separately and attributes it to the product", () => {
    const { writes } = buildVisitorDailyStatWrites(
      [
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v1",
          occurredAt: "2026-07-27T12:00:00.000Z",
          path: "/en/product/sample-partner-product",
          locale: "en",
        }),
        event({
          eventType: "EXTERNAL_CLICK",
          visitorId: "v1",
          occurredAt: "2026-07-27T12:05:00.000Z",
          path: "/en/product/sample-partner-product",
          locale: "en",
          productSlug: "sample-partner-product",
          metadata: { href: "https://partner.example/sample-product" },
        }),
        event({
          eventType: "ADD_TO_CART",
          visitorId: "v2",
          occurredAt: "2026-07-27T13:00:00.000Z",
          path: "/en/product/sample-product",
          locale: "en",
          productSlug: "sample-product",
        }),
      ],
      "2026-07-27",
      "UTC",
    );

    const overallAll = writes.find(
      (w) => w.dimension === "OVERALL" && w.dimensionValue === "ALL",
    );
    expect(overallAll?.bucket.externalClicks).toBe(1);
    expect(overallAll?.bucket.addToCarts).toBe(1);
    expect(overallAll?.bucket.productViews).toBe(1);

    const partner = writes.find(
      (w) =>
        w.dimension === "PRODUCT" &&
        w.dimensionValue === "en:sample-partner-product",
    );
    expect(partner?.bucket.externalClicks).toBe(1);
    expect(partner?.bucket.addToCarts).toBe(0);

    const local = writes.find(
      (w) =>
        w.dimension === "PRODUCT" && w.dimensionValue === "en:sample-product",
    );
    expect(local?.bucket.externalClicks).toBe(0);
    expect(local?.bucket.addToCarts).toBe(1);
  });

  it("keeps events without locale in OVERALL ALL only", () => {
    const { writes } = buildVisitorDailyStatWrites(
      [
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v9",
          occurredAt: "2026-07-27T12:00:00.000Z",
          path: "/mystery",
          locale: null,
        }),
      ],
      "2026-07-27",
      "UTC",
    );

    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      dimension: "OVERALL",
      dimensionValue: "ALL",
    });
    expect(writes[0].bucket.pageViews).toBe(1);
  });
});

describe("collectEventDatesInTimeZone", () => {
  it("returns sorted unique store-calendar dates", async () => {
    const { collectEventDatesInTimeZone } =
      await import("./aggregateVisitorStats");
    const dates = collectEventDatesInTimeZone(
      [
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v1",
          occurredAt: "2026-07-27T01:00:00.000Z",
        }),
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v2",
          occurredAt: "2026-07-28T15:00:00.000Z",
        }),
        event({
          eventType: "PAGE_VIEW",
          visitorId: "v3",
          occurredAt: "2026-07-27T22:00:00.000Z",
        }),
      ],
      "UTC",
    );
    expect(dates).toEqual(["2026-07-27", "2026-07-28"]);
  });
});
