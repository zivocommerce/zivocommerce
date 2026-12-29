// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import en from "@/i18n/locales/admin/en.json";
import zh from "@/i18n/locales/admin/zh.json";
import { conversion, difference } from "@/lib/admin/fetchDashboardStats";
import Dashboard from "./page";

vi.mock("@/components/admin/dashboard/overview.module.css", () => ({
  default: {},
}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({ rpc }),
}));
vi.mock("@/components/admin/AdminLink", () => ({ default: "a" }));
vi.mock("@/components/admin/dashboard/SiteSetupBanner", () => ({
  default: () => null,
}));
vi.mock("@/components/admin/dashboard/AdminDashboardTodo", () => ({
  default: () => null,
}));
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@mui/icons-material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/icons-material");
});
it("compares percentages, percentage points and periods without a baseline", () => {
  expect(difference(120, 100)).toBe(20);
  expect(difference(0, 5)).toBe(-100);
  expect(difference(5, 0)).toBe("new");
  expect(difference(0, 0)).toBe(0);
  expect(difference(1.5, 1.2, true)).toBeCloseTo(0.3);
  expect(difference(0, null, true)).toBeNull();
  expect(
    conversion({ visitors: 0, orders: 2, paid: 1, revenue: 20 }),
  ).toBeNull();
  expect(conversion({ visitors: 50, orders: 3, paid: 1, revenue: 20 })).toBe(2);
});
it.each([
  ["zh", zh],
  ["en", en],
] as const)(
  "renders the %s overview and switches ranges",
  async (locale, catalog) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    rpc.mockImplementation(async (_name, { period_days }) => ({
      data: {
        currency: "USD",
        timezone: "UTC",
        current: { orders: 10, paid: 3, visitors: 200, revenue: 123 },
        previous: { orders: 5, paid: 1, visitors: 100, revenue: 99 },
        series: Array.from({ length: period_days }, (_, i) => ({
          day: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
          amount: i === 0 ? 123 : 0,
        })),
        low: [
          {
            slug: "sample-product",
            name: { en: "Sample Product", zh: "示例商品" },
            stock: 1,
          },
        ],
        fulfill: 1,
        returns: 0,
        tickets: 2,
        recent: [
          {
            id: "12345678-1234",
            order_number: "HAV2QDUF",
            created_at: "2026-01-02T09:30:00Z",
            status: "PAID",
            fulfillment_status: "SHIPPED",
            currency: "USD",
            total: 123,
          },
        ],
      },
    }));
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    try {
      await act(async () => {
        const providerProps = {
          locale,
          timeZone: "UTC",
          messages: { admin: catalog },
          children: createElement(Dashboard),
        };
        root.render(createElement(NextIntlClientProvider, providerProps));
      });
      expect(container.textContent).toContain("1.50%");
      expect(container.textContent).toContain(
        catalog.orders.gen3Fulfillment.SHIPPED,
      );
      expect(
        container.querySelector("polyline")?.getAttribute("points")?.split(" "),
      ).toHaveLength(30);
      const week =
        container.querySelector<HTMLButtonElement>('button[value="7"]')!;
      await act(async () => week.click());
      expect(week.getAttribute("aria-pressed")).toBe("true");
      expect(
        container.querySelector("input[type=range]")?.getAttribute("max"),
      ).toBe("6");
      expect(rpc).toHaveBeenLastCalledWith("admin_store_overview", {
        period_days: 7,
      });
      const button = Array.from(container.querySelectorAll("button")).find(
        (el) => el.textContent?.includes(catalog.dashboard.tasks.inventory),
      );
      await act(async () => button!.click());
      expect(
        document.querySelector("[role=dialog] a")?.getAttribute("href"),
      ).toBe("/products/edit/sample-product");
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  },
);
