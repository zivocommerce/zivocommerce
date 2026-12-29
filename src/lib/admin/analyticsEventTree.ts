import {
  type AnalyticsDurationHelpers,
  type AnalyticsTranslate,
  getVisitorEventLabel,
  toCountableDurationSeconds,
  type VisitorEventDuration,
} from "@/lib/admin/analyticsLabels";

export type VisitorEventTreeEvent = {
  id: string;
  visitorId: string;
  eventType: string;
  occurredAt: string;
  path?: string | null;
  productSlug?: string | null;
  searchQuery?: string | null;
  locale?: string | null;
  metadata?: unknown;
};

export type VisitorEventPageBlock = {
  pageEvent: VisitorEventTreeEvent;
  actions: VisitorEventTreeEvent[];
};

export type VisitorEventTreeSection = {
  visitorId: string;
  pages: VisitorEventPageBlock[];
};

type PageGroup = VisitorEventPageBlock;

const PAGE_ROOT_TYPE = "PAGE_VIEW";

function sortByTimeAsc<T extends { occurredAt: string }>(events: T[]): T[] {
  return [...events].sort(
    (a, b) =>
      new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime(),
  );
}

function buildPageGroups(events: VisitorEventTreeEvent[]): PageGroup[] {
  const sorted = sortByTimeAsc(events);
  const groups: PageGroup[] = [];
  let current: PageGroup | null = null;

  for (const event of sorted) {
    if (event.eventType === PAGE_ROOT_TYPE) {
      if (current) groups.push(current);
      current = { pageEvent: event, actions: [] };
      continue;
    }

    if (current) {
      current.actions.push(event);
      continue;
    }

    groups.push({ pageEvent: event, actions: [] });
  }

  if (current) groups.push(current);
  return groups;
}

function matchesEventTypeFilter(
  event: VisitorEventTreeEvent,
  eventTypeFilter: string,
): boolean {
  return eventTypeFilter === "ALL" || event.eventType === eventTypeFilter;
}

function filterPageGroups(
  groups: PageGroup[],
  eventTypeFilter: string,
): PageGroup[] {
  if (eventTypeFilter === "ALL") return groups;

  return groups
    .map((group) => {
      const pageMatches = matchesEventTypeFilter(
        group.pageEvent,
        eventTypeFilter,
      );
      const actions = group.actions.filter((action) =>
        matchesEventTypeFilter(action, eventTypeFilter),
      );

      if (group.pageEvent.eventType === PAGE_ROOT_TYPE) {
        if (!pageMatches && actions.length === 0) return null;
        return {
          pageEvent: group.pageEvent,
          actions: pageMatches ? actions : actions.length > 0 ? actions : [],
        };
      }

      return pageMatches ? group : null;
    })
    .filter((group): group is PageGroup => group !== null)
    .filter(
      (group) =>
        group.pageEvent.eventType !== PAGE_ROOT_TYPE ||
        matchesEventTypeFilter(group.pageEvent, eventTypeFilter) ||
        group.actions.length > 0,
    );
}

/** Group events into tree rows by page → action (linux tree style), earliest to latest */
export function buildVisitorEventTreeSections(
  events: VisitorEventTreeEvent[],
  options?: { eventTypeFilter?: string },
): VisitorEventTreeSection[] {
  const eventTypeFilter = options?.eventTypeFilter ?? "ALL";
  const byVisitor = new Map<string, VisitorEventTreeEvent[]>();

  for (const event of events) {
    if (!event.id || !event.visitorId || !event.occurredAt) continue;
    const group = byVisitor.get(event.visitorId) ?? [];
    group.push(event);
    byVisitor.set(event.visitorId, group);
  }

  const visitorOrder = [...byVisitor.entries()].sort((a, b) => {
    const earliestA = Math.min(
      ...a[1].map((item) => new Date(item.occurredAt).getTime()),
    );
    const earliestB = Math.min(
      ...b[1].map((item) => new Date(item.occurredAt).getTime()),
    );
    return earliestA - earliestB;
  });

  return visitorOrder
    .map(([visitorId, visitorEvents]) => {
      const pages = filterPageGroups(
        buildPageGroups(visitorEvents),
        eventTypeFilter,
      );
      return { visitorId, pages };
    })
    .filter((section) => section.pages.length > 0);
}

export const EVENT_TYPE_CHIP_COLOR: Record<
  string,
  "default" | "primary" | "secondary" | "success" | "warning" | "info" | "error"
> = {
  PAGE_VIEW: "primary",
  PRODUCT_VIEW: "info",
  SEARCH: "secondary",
  ADD_TO_CART: "success",
  REMOVE_FROM_CART: "warning",
  CHECKOUT_START: "error",
  BANNER_CLICK: "default",
  EXTERNAL_CLICK: "info",
};

export function getEventTypeLabel(
  event: VisitorEventTreeEvent,
  t: AnalyticsTranslate,
): string {
  return getVisitorEventLabel(event.eventType, t);
}

function metadataString(metadata: unknown, key: string): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }
  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function getEventDetail(event: VisitorEventTreeEvent): string | null {
  if (event.eventType === PAGE_ROOT_TYPE) {
    return event.path || null;
  }
  if (event.eventType === "EXTERNAL_CLICK") {
    const parts = [
      event.productSlug,
      metadataString(event.metadata, "variantLabel") ||
        metadataString(event.metadata, "variantId"),
      metadataString(event.metadata, "href"),
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(" · ");
  }
  if (event.productSlug) return event.productSlug;
  if (event.searchQuery) return `「${event.searchQuery}」`;
  if (event.path) return event.path;
  return null;
}

export function formatEventTreeLabel(
  event: VisitorEventTreeEvent,
  t: AnalyticsTranslate,
): string {
  const typeLabel = getEventTypeLabel(event, t);
  const detail = getEventDetail(event);

  if (event.eventType === PAGE_ROOT_TYPE) {
    return detail || typeLabel;
  }

  return detail ? `${typeLabel} · ${detail}` : typeLabel;
}

export function getEventDurationLabel(
  eventId: string,
  durationByEventId: Map<string, VisitorEventDuration>,
): string {
  return durationByEventId.get(eventId)?.label ?? "-";
}

/** Compute dwell/gap per page block so the timeline matches the tree layout */
export function buildPageBlockDurationMap(
  sections: VisitorEventTreeSection[],
  helpers: AnalyticsDurationHelpers,
): Map<string, VisitorEventDuration> {
  const map = new Map<string, VisitorEventDuration>();

  for (const section of sections) {
    section.pages.forEach((block, pageIndex) => {
      const nextBlock = section.pages[pageIndex + 1];
      const pageTime = new Date(block.pageEvent.occurredAt).getTime();

      if (nextBlock) {
        const rawStaySeconds = Math.max(
          0,
          (new Date(nextBlock.pageEvent.occurredAt).getTime() - pageTime) /
            1000,
        );
        const staySeconds = toCountableDurationSeconds(rawStaySeconds);
        map.set(block.pageEvent.id, {
          label:
            staySeconds == null
              ? helpers.gapTooLong
              : helpers.buildStayLabel(staySeconds),
          seconds: staySeconds,
        });
      } else {
        const lastAction = block.actions[block.actions.length - 1];
        const endTime = lastAction
          ? new Date(lastAction.occurredAt).getTime()
          : pageTime;
        const rawStaySeconds = Math.max(0, (endTime - pageTime) / 1000);
        const staySeconds = toCountableDurationSeconds(rawStaySeconds);
        map.set(block.pageEvent.id, {
          label:
            staySeconds == null
              ? helpers.gapTooLong
              : staySeconds > 0
                ? helpers.buildStayLabel(staySeconds)
                : helpers.currentPage,
          seconds: staySeconds != null && staySeconds > 0 ? staySeconds : null,
        });
      }

      block.actions.forEach((action, actionIndex) => {
        const prevTime =
          actionIndex === 0
            ? pageTime
            : new Date(block.actions[actionIndex - 1].occurredAt).getTime();
        const rawGapSeconds = Math.max(
          0,
          (new Date(action.occurredAt).getTime() - prevTime) / 1000,
        );
        const gapSeconds = toCountableDurationSeconds(rawGapSeconds);
        map.set(action.id, {
          label:
            gapSeconds == null
              ? helpers.gapTooLong
              : helpers.buildGapAfterActionLabel(gapSeconds),
          seconds: gapSeconds,
        });
      });
    });
  }

  return map;
}
